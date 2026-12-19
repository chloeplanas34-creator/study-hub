// HISTOMAP : carte du monde interactive, frises, personnages, défis, exploration libre.
import { h, icon, toast, shuffle } from '../core/ui.js';
import { db } from '../core/db.js';
import { createMap } from '../components/worldmap.js';
import { COUNTRIES, CONTINENTS, CONT_COLORS } from '../data/countries.js';
import { EVENTS, FIGURES, THEMES, PERIODS, ev, fig } from '../data/histo-data.js';
import { KINDS, LEVELS, buildChallenge, checkAnswer, saveHistoResult, discover, getSeen, eventsByTheme, loadWorld } from '../logic/histo.js';

const TABS = [['map', 'Carte & exploration', 'map'], ['timeline', 'Frises', 'time'], ['figures', 'Personnages', 'star'], ['challenges', 'Défis', 'quiz']];

export default async function (root, _m, path) {
  const parts = path.split('/').filter(Boolean); // ['histomap', tab, arg]
  root.dataset.title = 'HISTOMAP';
  if (parts[1] === 'event') return eventPage(root, parts[2]);
  if (parts[1] === 'figures' && parts[2]) return figurePage(root, parts[2]);
  const tab = TABS.some(t => t[0] === parts[1]) ? parts[1] : 'map';
  root.append(
    h('div', { class: 'hero' }, h('h1', {}, 'HISTOMAP'), h('p', {}, "Explore le monde sur une carte interactive, remonte le temps sur des frises et rencontre celles et ceux qui ont fait l'histoire du programme de 3ᵉ.")),
    h('div', { class: 'tabs', role: 'tablist', style: { marginTop: '20px' } }, TABS.map(([k, l, i]) => h('a', { href: k === 'map' ? '#/histomap' : '#/histomap/' + k, class: k === tab ? 'active' : '', role: 'tab', 'aria-selected': k === tab }, h('span', { html: icon(i) }), l))));
  const area = h('div'); root.append(area);
  const cleanup = await ({ map: mapTab, timeline: timelineTab, figures: figuresTab, challenges: challengesTab })[tab](area, parts[2]);
  root.append(h('div', { class: 'notice', style: { marginTop: '24px' } }, h('span', { html: icon('info') }), h('div', {}, h('b', {}, 'À savoir : '), "la carte montre les frontières actuelles (fond Natural Earth simplifié : les très petits États n'apparaissent pas). Les événements historiques sont placés à leur lieu principal. Les textes sont des résumés : vérifie toujours avec ton manuel et ton cours.")));
  return cleanup;
}

// ---------- briques communes ----------
const themeChip = th => h('span', { class: 'chip', style: { borderColor: THEMES[th].col, color: THEMES[th].col } }, THEMES[th].n);
function eventDetail(e, { compact = false } = {}) {
  return h('div', { class: 'stack' },
    h('div', { class: 'row' }, themeChip(e.th), h('span', { class: 'chip p' }, e.date)),
    h('h3', { style: { margin: 0 } }, e.title), h('div', { class: 'muted small' }, '📍 ' + e.place),
    h('p', { style: { margin: 0 } }, e.text),
    e.figs.length ? h('div', {}, h('b', { class: 'small' }, 'Personnages liés'), h('div', { class: 'row', style: { marginTop: '6px' } }, e.figs.map(id => h('a', { class: 'chip p', href: '#/histomap/figures/' + id }, fig(id).name)))) : null,
    compact ? null : h('div', { class: 'row' }, h('a', { class: 'btn sm', href: '#/histomap/event/' + e.id }, 'Fiche complète'), h('a', { class: 'btn sm', href: '#/histomap/timeline/' + e.th }, 'Voir la frise')));
}
const seenEvent = e => discover('events', e.id, 'Événement : ' + e.title, '#/histomap/event/' + e.id);
const seenFigure = f => discover('figures', f.id, 'Personnage : ' + f.name, '#/histomap/figures/' + f.id);

// ============ CARTE & EXPLORATION ============
async function mapTab(area, focusId) {
  const info = h('div', { class: 'card stack' }), seenBox = h('div', { class: 'small muted' });
  const layerDefs = [['borders', 'Frontières'], ['continents', 'Couleurs par continent'], ['capitals', 'Capitales'], ['names', 'Noms des pays'], ['events', 'Événements historiques'], ['grid', 'Repères (équateur, tropiques…)']];
  const flt = { th: '', per: 'all' };
  const boxes = {}; let map;
  const evFilters = h('div', { class: 'grid g2', hidden: true });
  const themeSel = h('select', { 'aria-label': 'Thème des événements', onchange: e => { flt.th = e.target.value; applyEvents(); } }, h('option', { value: '' }, 'Tous les thèmes'), Object.entries(THEMES).map(([k, t]) => h('option', { value: k }, t.n)));
  const perSel = h('select', { 'aria-label': 'Période', onchange: e => { flt.per = e.target.value; applyEvents(); } }, PERIODS.map(([k, l]) => h('option', { value: k }, l)));
  evFilters.append(themeSel, perSel);
  const countSel = h('select', { 'aria-label': 'Aller à un pays', onchange: e => { if (e.target.value) { showCountry(e.target.value); map.zoomToCountry(e.target.value); } } }, h('option', { value: '' }, 'Aller à un pays…'),
    Object.values(COUNTRIES).filter(c => c.cont && c.key !== '010').sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(c => h('option', { value: c.key }, c.name)));
  const legend = h('div', { class: 'legend', hidden: true }, Object.entries(THEMES).map(([k, t]) => h('span', {}, h('i', { style: { background: t.col } }), t.n)));
  const contLegend = h('div', { class: 'legend', hidden: true }, Object.entries(CONTINENTS).map(([k, n]) => h('span', {}, h('i', { style: { background: CONT_COLORS[k] } }), n)));
  const layerBar = h('div', { class: 'layers', role: 'group', 'aria-label': 'Calques de la carte' }, layerDefs.map(([k, l]) => h('label', {}, boxes[k] = h('input', { type: 'checkbox', checked: k === 'borders', onchange: () => { map.setLayers({ [k]: boxes[k].checked }); sync(); } }), l)));
  const sync = () => { const L = map.layers(); evFilters.hidden = legend.hidden = !L.events; contLegend.hidden = !L.continents; };
  const applyEvents = () => { const [, , a, b] = PERIODS.find(p => p[0] === flt.per); map.setEvents(EVENTS.filter(e => (!flt.th || e.th === flt.th) && e.y >= a && e.y < b)); };

  function showCountry(key) {
    const c = COUNTRIES[key]; map.select(key);
    discover('countries', key, 'Pays : ' + (c?.name || key), '#/histomap');
    info.replaceChildren(h('div', { class: 'row' }, h('span', { class: 'chip p' }, c?.cont ? CONTINENTS[c.cont] : 'Territoire')), h('h3', { style: { margin: 0 } }, c?.name || key),
      c?.capital ? h('div', {}, h('b', {}, 'Capitale : '), c.capital) : h('div', { class: 'muted small' }, 'Capitale non indiquée (territoire ou statut contesté).'),
      h('div', { class: 'row' }, c?.capital ? h('button', { class: 'btn sm', onclick: () => { map.setLayers({ capitals: true }); boxes.capitals.checked = true; map.zoomToPoint(c.lat, c.lon, 8); } }, 'Voir la capitale') : null, h('button', { class: 'btn sm', onclick: () => map.zoomToCountry(key) }, 'Zoomer sur le pays')));
    refreshSeen();
  }
  function showEvent(e) {
    map.zoomToPoint(e.lat, e.lon, 5); map.pulseEvent(e.id); seenEvent(e);
    info.replaceChildren(eventDetail(e)); refreshSeen();
  }
  async function showRandom() {
    const r = Math.random();
    if (r < 0.4) { const e = EVENTS[Math.floor(Math.random() * EVENTS.length)]; if (!map.layers().events) { map.setLayers({ events: true }); boxes.events.checked = true; applyEvents(); sync(); } showEvent(e); }
    else if (r < 0.7) { const f = FIGURES[Math.floor(Math.random() * FIGURES.length)]; seenFigure(f); info.replaceChildren(figureSummary(f)); refreshSeen(); }
    else { const list = Object.values(COUNTRIES).filter(c => c.cont && c.key !== '010'); const c = list[Math.floor(Math.random() * list.length)]; showCountry(c.key); map.zoomToCountry(c.key); }
  }
  async function refreshSeen() { const s = await getSeen(); seenBox.textContent = `Découvert jusqu'ici : ${s.countries.length} pays, ${s.events.length}/${EVENTS.length} événements, ${s.figures.length}/${FIGURES.length} personnages.`; }

  const mapHost = h('div');
  area.append(h('div', { class: 'stack' }, layerBar, h('div', { class: 'split' }, h('div', { class: 'stack' }, mapHost, evFilters, legend, contLegend, h('div', { class: 'small muted' }, 'Molette ou pincement pour zoomer, glisser pour te déplacer (ou flèches du clavier, + et − pour zoomer). Clique sur un pays ou un point coloré.')),
    h('div', { class: 'stack' }, h('div', { class: 'card stack' }, h('h3', { style: { margin: 0 } }, 'Exploration libre'), countSel, h('button', { class: 'btn primary', onclick: showRandom }, h('span', { html: icon('sparkles' ) }), 'Découvrir quelque chose au hasard'), seenBox), info))));
  info.append(h('h3', {}, 'Infos'), h('p', { class: 'muted', style: { margin: 0 } }, 'Clique sur un pays pour voir sa capitale et son continent. Active « Événements historiques » pour placer les événements du programme sur la carte.'));
  try { map = await createMap(mapHost, { onCountry: showCountry, onEvent: showEvent }); } catch (e) { mapHost.append(h('div', { class: 'notice bad' }, h('span', { html: icon('alert') }), h('div', {}, h('b', {}, 'La carte n\'a pas pu se charger : '), String(e.message || e)))); return; }
  applyEvents(); refreshSeen();
  if (focusId && ev(focusId)) { map.setLayers({ events: true }); boxes.events.checked = true; sync(); showEvent(ev(focusId)); }
  return () => { map = null; };
}

function figureSummary(f) {
  return h('div', { class: 'stack' }, h('div', { class: 'row' }, h('span', { class: 'chip p' }, f.country), h('span', { class: 'chip' }, `${f.b}-${f.d}`)), h('h3', { style: { margin: 0 } }, f.name), h('div', { class: 'muted small' }, f.role), h('p', { style: { margin: 0 } }, f.text), h('a', { class: 'btn sm', href: '#/histomap/figures/' + f.id }, 'Fiche complète'));
}

// ============ FRISES ============
async function timelineTab(area, themeArg) {
  let th = THEMES[themeArg] ? themeArg : '', mult = 1, openId = null;
  const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Thèmes' }), host = h('div'), detail = h('div', { class: 'card', style: { marginTop: '14px' } });
  const drawChips = () => chips.replaceChildren(h('button', { class: 'chip ' + (!th ? 'p' : ''), 'aria-pressed': String(!th), onclick: () => { th = ''; draw(); } }, 'Tout'),
    ...Object.entries(THEMES).map(([k, t]) => h('button', { class: 'chip ' + (th === k ? 'p' : ''), 'aria-pressed': String(th === k), onclick: () => { th = k; draw(); } }, h('i', { style: { width: '9px', height: '9px', borderRadius: '50%', background: t.col, display: 'inline-block' } }), t.n)));
  const zoom = h('input', { type: 'range', min: 0.6, max: 2.5, step: 0.1, value: 1, 'aria-label': 'Zoom de la frise', oninput: e => { mult = +e.target.value; layout(); } });
  let list = [];
  function layout() {
    host.replaceChildren(); if (!list.length) return;
    const tmin = Math.floor(list[0].t) - 0, tmax = Math.ceil(list[list.length - 1].t) + 1, CARD = 176, LANE = 86, PAD = 40;
    const lanesFor = px => { const last = []; list.forEach(e => { const x = (e.t - tmin) * px; let l = last.findIndex(end => end <= x); if (l < 0) { l = last.length; } last[l] = x + CARD; e._lane = l; }); return last.length; };
    let px = 8; while (lanesFor(px) > 6 && px < 220) px *= 1.15; px *= mult; lanesFor(px);
    const lanes = Math.max(...list.map(e => e._lane)) + 1, up = Math.ceil(lanes / 2), down = Math.floor(lanes / 2);
    const axisY = up * LANE + 24, width = (tmax - tmin) * px + CARD + PAD * 2, height = axisY + down * LANE + 70;
    const tl = h('div', { class: 'tl', style: { width: width + 'px', height: height + 'px' } }); tl.append(h('div', { class: 'tl-axis', style: { top: axisY + 'px', width: width + 'px' } }));
    const step = px >= 60 ? 1 : px >= 28 ? 2 : px >= 14 ? 5 : 10;
    for (let y = Math.ceil(tmin / step) * step; y <= tmax; y += step) tl.append(h('div', { class: 'tl-tick', style: { left: PAD + (y - tmin) * px + 'px', top: axisY + 14 + 'px' } }, y));
    list.forEach(e => {
      const x = PAD + (e.t - tmin) * px, above = e._lane % 2 === 0, k = Math.floor(e._lane / 2), top = above ? axisY - 12 - (k + 1) * LANE : axisY + 36 + k * LANE;
      const y1 = above ? top + LANE - 14 : axisY, y2 = above ? axisY : top;
      tl.append(h('div', { class: 'tl-line', style: { left: x + 'px', top: Math.min(y1, y2) + 'px', height: Math.abs(y2 - y1) + 'px' } }),
        h('div', { class: 'tl-dot', style: { left: x + 'px', top: axisY + 'px', background: THEMES[e.th].col } }),
        h('button', { class: 'tl-ev' + (openId === e.id ? ' on' : ''), style: { left: x + 'px', top: top + 'px', height: LANE - 14 + 'px', borderLeft: `5px solid ${THEMES[e.th].col}`, overflow: 'hidden' }, 'aria-label': `${e.date} : ${e.title}`, onclick: () => open(e) }, h('b', {}, e.date), e.title));
    });
    host.append(h('div', { class: 'tl-scroll', tabindex: 0, 'aria-label': 'Frise chronologique, défile horizontalement' }, tl));
  }
  function open(e) { openId = e.id; seenEvent(e); detail.replaceChildren(eventDetail(e)); host.querySelectorAll('.tl-ev').forEach(b => b.classList.toggle('on', b.getAttribute('aria-label').endsWith(e.title))); detail.append(h('a', { class: 'btn sm', style: { marginTop: '10px' }, href: '#/histomap/map/' + e.id }, h('span', { html: icon('map') }), 'Voir sur la carte')); }
  function draw() { drawChips(); list = eventsByTheme(th); layout(); detail.replaceChildren(h('p', { class: 'muted', style: { margin: 0 } }, th ? THEMES[th].d + ' Clique sur un événement pour le détailler.' : 'Clique sur un événement de la frise pour le détailler. Choisis un thème pour zoomer sur une période précise.')); openId = null; }
  area.append(h('div', { class: 'stack' }, chips, h('label', { class: 'row small', style: { maxWidth: '320px' } }, 'Zoom de la frise', zoom), host, detail)); draw();
}

// ============ PERSONNAGES ============
async function figuresTab(area) {
  const seen = (await getSeen()).figures; let q = '';
  const list = h('div', { class: 'grid g3' });
  const draw = () => { const n = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const res = FIGURES.filter(f => !q || n([f.name, f.country, f.role, f.text].join(' ')).includes(n(q)));
    list.replaceChildren(...(res.length ? res.map(f => h('a', { class: 'card', href: '#/histomap/figures/' + f.id, style: { color: 'var(--text)', textDecoration: 'none', display: 'flex', gap: '14px', alignItems: 'center' } }, h('div', { class: 'fig-photo', 'aria-hidden': 'true' }, f.name.split(/[\s(]+/).filter(w => /^[A-ZÉ]/.test(w)).slice(-2).map(w => w[0]).join('')),
      h('div', {}, h('b', {}, f.name), h('div', { class: 'muted small' }, `${f.b}-${f.d} · ${f.country}`), seen.includes(f.id) ? h('span', { class: 'chip ok' }, 'Déjà consulté') : null))) : [h('div', { class: 'empty', style: { gridColumn: '1/-1' } }, 'Aucun personnage ne correspond.')])); };
  area.append(h('div', { class: 'stack' }, h('input', { type: 'search', placeholder: 'Chercher un personnage, un pays, un rôle…', 'aria-label': 'Rechercher un personnage', oninput: e => { q = e.target.value; draw(); } }), list)); draw();
}
async function figurePage(root, id) {
  const f = fig(id);
  if (!f) { root.append(h('div', { class: 'empty' }, h('h2', {}, 'Personnage introuvable'), h('a', { class: 'btn primary', href: '#/histomap/figures' }, 'Tous les personnages'))); return; }
  root.dataset.title = f.name; seenFigure(f);
  const evs = EVENTS.filter(e => e.figs.includes(id)).sort((a, b) => a.t - b.t), span = 2002 - 1840;
  root.append(h('div', { class: 'crumbs' }, h('a', { href: '#/histomap/figures' }, 'HISTOMAP › Personnages'), ' › ', f.name),
    h('div', { class: 'card stack' }, h('div', { class: 'row' }, h('span', { class: 'chip p' }, f.country), h('span', { class: 'chip' }, `${f.b}-${f.d}`), h('span', { class: 'chip' }, `${f.d - f.b} ans`)), h('h1', { style: { margin: 0 } }, f.name), h('div', { class: 'muted' }, f.role), h('p', { style: { margin: 0 } }, f.text),
      h('div', { 'aria-label': `Vie de ${f.b} à ${f.d}`, role: 'img' }, h('div', { class: 'life' }, h('i', { style: { left: Math.max(0, (f.b - 1840) / span * 100) + '%', width: (Math.min(2002, f.d) - f.b) / span * 100 + '%' } })), h('div', { class: 'row spread small muted' }, h('span', {}, '1840'), h('span', {}, '2002')))),
    h('div', { class: 'grid g2', style: { marginTop: '16px', alignItems: 'start' } },
      h('div', { class: 'card stack' }, h('h3', {}, 'À retenir'), h('ul', { style: { margin: 0, paddingLeft: '20px' } }, f.facts.map(x => h('li', {}, x)))),
      h('div', { class: 'card stack' }, h('h3', {}, 'Événements liés'), evs.length ? evs.map(e => h('a', { class: 'list-item', href: '#/histomap/event/' + e.id }, h('span', { html: icon('clock') }), h('div', { class: 'grow' }, h('b', {}, e.title), h('div', { class: 'muted small' }, e.date)))) : h('p', { class: 'muted' }, 'Aucun événement lié dans cette base.'))));
}

// ============ PAGE ÉVÉNEMENT ============
async function eventPage(root, id) {
  const e = ev(id);
  if (!e) { root.append(h('div', { class: 'empty' }, h('h2', {}, 'Événement introuvable'), h('a', { class: 'btn primary', href: '#/histomap/timeline' }, 'Voir les frises'))); return; }
  root.dataset.title = e.title; seenEvent(e);
  const sib = eventsByTheme(e.th), i = sib.findIndex(x => x.id === id), host = h('div');
  root.append(h('div', { class: 'crumbs' }, h('a', { href: '#/histomap/timeline/' + e.th }, 'HISTOMAP › ' + THEMES[e.th].n), ' › ', e.title),
    h('div', { class: 'split' }, h('div', { class: 'card' }, eventDetail(e, { compact: true })), host),
    h('div', { class: 'row spread', style: { marginTop: '16px' } }, i > 0 ? h('a', { class: 'btn', href: '#/histomap/event/' + sib[i - 1].id }, '← ' + sib[i - 1].title) : h('span'), i < sib.length - 1 ? h('a', { class: 'btn', href: '#/histomap/event/' + sib[i + 1].id }, sib[i + 1].title + ' →') : null));
  try { const map = await createMap(host, { height: '340px', layers: { events: true } }); map.setEvents([e]); map.zoomToPoint(e.lat, e.lon, 5); } catch (err) { host.append(h('div', { class: 'notice bad' }, 'Carte indisponible : ' + err.message)); }
}

// ============ DÉFIS ============
async function challengesTab(area) {
  const stage = h('div'); area.append(stage);
  let level = 'easy';
  const results = await db.kvGet('histoResults', []);
  function menu() {
    const best = (k, l) => { const r = results.filter(x => x.kind === k && x.level === l); return r.length ? Math.max(...r.map(x => Math.round(x.score / x.total * 100))) : null; };
    stage.replaceChildren(h('div', { class: 'stack' },
      h('div', { class: 'card row' }, h('b', {}, 'Niveau :'), h('div', { class: 'row', role: 'group', 'aria-label': 'Niveau de difficulté' }, Object.entries(LEVELS).map(([k, l]) => h('button', { class: 'chip ' + (level === k ? 'p' : ''), 'aria-pressed': String(level === k), onclick: () => { level = k; menu(); } }, l)))),
      h('div', { class: 'grid g3' }, Object.entries(KINDS).map(([k, d]) => { const b = best(k, level); return h('div', { class: 'card stack' }, h('div', { class: 'row' }, h('span', { class: 'chip p', html: icon(d.icon) })), h('h3', { style: { margin: 0 } }, d.n), h('p', { class: 'muted small', style: { margin: 0 } }, d.d), b != null ? h('span', { class: 'chip ok' }, `Meilleur score (${LEVELS[level]}) : ${b} %`) : null, h('button', { class: 'btn primary', onclick: () => start(k) }, 'Lancer le défi')); })),
      results.length ? h('div', { class: 'card stack' }, h('h3', {}, 'Derniers défis'), results.slice(-6).reverse().map(r => h('div', { class: 'list-item' }, h('span', { class: 'chip ' + (r.score / r.total >= .7 ? 'ok' : 'warn') }, `${r.score}/${r.total}`), h('div', { class: 'grow' }, h('b', {}, KINDS[r.kind].n), h('span', { class: 'muted small' }, ` · ${LEVELS[r.level]}`)), h('span', { class: 'muted small' }, new Date(r.ts).toLocaleDateString('fr-FR'))))) : null));
  }
  async function start(kind) {
    stage.replaceChildren(h('div', { class: 'center muted', style: { padding: '40px' } }, h('span', { class: 'spinner' })));
    const world = kind === 'locate' ? await loadWorld() : null;
    const qs = buildChallenge(kind, level, { world, n: kind === 'order' ? 5 : 10 });
    if (!qs.length) { toast('Impossible de préparer ce défi.', 'err'); return menu(); }
    const wrong = []; let i = 0, score = 0, map = null;
    const ask = async () => {
      const q = qs[i], head = h('div', { class: 'row spread' }, h('b', {}, `${KINDS[kind].n} · ${LEVELS[level]}`), h('span', { class: 'chip' }, `Question ${i + 1}/${qs.length}`)), prog = h('div', { class: 'progress' }, h('i', { style: { width: (i / qs.length * 100) + '%' } }));
      const fb = h('div', { 'aria-live': 'polite' }), body = h('div', { class: 'stack' });
      const done = (ok, given) => { if (ok) score++; else wrong.push(q); fb.replaceChildren(h('div', { class: 'notice ' + (ok ? '' : 'warn') }, h('span', { html: icon(ok ? 'check' : 'info') }), h('div', {}, h('b', {}, ok ? 'Bravo ! ' : 'Pas tout à fait. '), q.explain)), h('div', { style: { marginTop: '12px' } }, h('button', { class: 'btn primary', autofocus: true, onclick: () => { i++; i < qs.length ? ask() : finish(); } }, i + 1 < qs.length ? 'Question suivante' : 'Voir mon résultat'))); fb.querySelector('button').focus(); };
      stage.replaceChildren(h('div', { class: 'card stack' }, head, prog, h('h3', { style: { margin: 0 } }, q.prompt), body, fb));
      if (q.type === 'mcq') q.options.forEach(o => { const b = h('button', { class: 'opt', onclick: () => { body.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (x.dataset.v === q.answer) x.classList.add('good'); }); const ok = o === q.answer; if (!ok) b.classList.add('wrong'); done(ok, o); } }, o); b.dataset.v = o; body.append(b); });
      else if (q.type === 'text') { const inp = h('input', { type: q.numeric ? 'number' : 'text', 'aria-label': 'Ta réponse', placeholder: 'Ta réponse…', autofocus: true }); const go = () => { if (!inp.value.trim()) return; inp.disabled = true; sub.disabled = true; done(checkAnswer(q, inp.value), inp.value); }; const sub = h('button', { class: 'btn primary', onclick: go }, 'Valider'); inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); body.append(h('div', { class: 'row' }, h('div', { style: { flex: 1, minWidth: '180px' } }, inp), sub)); setTimeout(() => inp.focus(), 0); }
      else if (q.type === 'order') {
        let cur = [...q.items]; const ul = h('ol', { class: 'order-list' }); let locked = false;
        const paint = () => ul.replaceChildren(...cur.map((id, k) => h('li', {}, h('b', {}, k + 1 + '.'), h('span', { style: { flex: 1 } }, ev(id).title, locked ? h('span', { class: 'muted small' }, ' — ' + ev(id).date) : null),
          locked ? null : h('button', { class: 'btn sm', 'aria-label': 'Monter : ' + ev(id).title, disabled: k === 0, onclick: () => { [cur[k - 1], cur[k]] = [cur[k], cur[k - 1]]; paint(); ul.children[k - 1].querySelector('button').focus(); } }, h('span', { html: icon('up') })),
          locked ? null : h('button', { class: 'btn sm', 'aria-label': 'Descendre : ' + ev(id).title, disabled: k === cur.length - 1, onclick: () => { [cur[k + 1], cur[k]] = [cur[k], cur[k + 1]]; paint(); ul.children[k + 1].querySelectorAll('button')[1].focus(); } }, h('span', { html: icon('down') }))))); 
        paint(); const val = h('button', { class: 'btn primary', onclick: () => { locked = true; val.disabled = true; const ok = checkAnswer(q, cur); paint(); ul.querySelectorAll('li').forEach((li, k) => li.classList.add(cur[k] === q.answer[k] ? 'good' : 'wrong')); done(ok, cur); } }, 'Valider mon classement');
        body.append(ul, h('div', {}, val));
      } else if (q.type === 'map') {
        const host = h('div'); body.append(host); let answered = false;
        map = await createMap(host, { names: false, height: 'min(62vh, 480px)', label: 'Carte muette : clique sur le pays demandé', onCountry: k => { if (answered) return; answered = true; const ok = k === q.answer; map.clearMarks(); map.mark(q.answer, 'ok'); if (!ok) map.mark(k, 'bad'); map.zoomToCountry(q.answer); done(ok, k); if (!ok) fb.prepend(h('div', { class: 'small muted', style: { marginBottom: '6px' } }, `Tu as cliqué sur : ${COUNTRIES[k]?.name || 'un autre pays'}.`)); } });
      }
    };
    const finish = async () => {
      const pct = Math.round(score / qs.length * 100); await saveHistoResult(kind, level, score, qs.length); results.push({ kind, level, score, total: qs.length, ts: Date.now() });
      stage.replaceChildren(h('div', { class: 'card stack center' }, h('h2', { style: { margin: 0 } }, `${score} / ${qs.length}`), h('div', { class: 'progress' }, h('i', { style: { width: pct + '%' } })), h('p', {}, pct >= 80 ? 'Excellent travail !' : pct >= 50 ? 'Bien joué, tu peux encore progresser.' : "Continue à t'entraîner : explore la carte et les frises, puis réessaie."),
        wrong.length ? h('div', { class: 'stack', style: { textAlign: 'left' } }, h('h3', {}, 'À revoir'), wrong.map(q => h('div', { class: 'list-item' }, h('span', { html: icon('info') }), h('div', { class: 'grow', style: { whiteSpace: 'normal' } }, h('b', {}, q.prompt.slice(0, 120)), h('div', { class: 'muted small' }, q.explain))))) : null,
        h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { class: 'btn primary', onclick: () => start(kind) }, h('span', { html: icon('refresh') }), 'Rejouer'), h('button', { class: 'btn', onclick: menu }, 'Autres défis'))));
    };
    ask();
  }
  menu();
}
