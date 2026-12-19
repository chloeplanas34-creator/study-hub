// ORIENT+ : catalogue de métiers, questionnaire d'intérêts, parcours après la 3ᵉ, favoris et comparateur.
import { h, icon, toast, esc } from '../core/ui.js';
import { db, logActivity } from '../core/db.js';
import { normalize } from '../logic/analyze.js';
import { CATS, JOBS, LEVELS, PATHWAYS, CALENDAR, QUESTIONS, ANSWERS, onisepSearch, ONISEP } from '../data/orient-data.js';

const TABS = [['jobs', 'Métiers', 'compass'], ['quiz', 'Questionnaire', 'quiz'], ['after', 'Après la 3ᵉ', 'steps'], ['favs', 'Favoris & comparateur', 'star']];
const cat = id => CATS.find(c => c.id === id);
const job = id => JOBS.find(j => j.id === id);
const MAXCMP = 3;

// ----- favoris et liste de comparaison (persistés localement) -----
export const getFavJobs = async () => (await db.all('favorites')).filter(f => f.kind === 'job').sort((a, b) => b.ts - a.ts).map(f => f.ref).filter(job);
const isFav = async id => !!(await db.get('favorites', 'job:' + id));
async function toggleFav(id) {
  if (await isFav(id)) { await db.del('favorites', 'job:' + id); toast('Retiré des favoris'); return false; }
  await db.put('favorites', { id: 'job:' + id, kind: 'job', ref: id, ts: Date.now() }); await logActivity('orient', 'Métier ajouté aux favoris : ' + job(id).n, '#/orient/job/' + id); toast('Ajouté aux favoris', 'ok'); return true;
}
const getCmp = async () => (await db.kvGet('orientCompare', [])).filter(job);
async function toggleCmp(id) {
  let l = await getCmp();
  if (l.includes(id)) l = l.filter(x => x !== id);
  else { if (l.length >= MAXCMP) { toast(`Tu peux comparer ${MAXCMP} métiers au maximum : retire-en un d'abord.`, 'err'); return false; } l.push(id); }
  await db.kvSet('orientCompare', l); return l.includes(id);
}

export default async function (root, _m, path) {
  const parts = path.split('/').filter(Boolean); // ['orient', 'job', id] | ['orient', tab]
  root.dataset.title = 'ORIENT+';
  if (parts[1] === 'job') return jobPage(root, parts[2]);
  const tab = TABS.some(t => t[0] === parts[1]) ? parts[1] : 'jobs';
  root.append(
    h('div', { class: 'hero' }, h('h1', {}, 'ORIENT+'), h('p', {}, 'Découvre des métiers, repère ce qui te plaît et prépare ton orientation après la 3ᵉ.')),
    h('div', { class: 'tabs', role: 'tablist', style: { marginTop: '20px' } }, TABS.map(([k, l, i]) => h('a', { href: k === 'jobs' ? '#/orient' : '#/orient/' + k, class: k === tab ? 'active' : '', role: 'tab', 'aria-selected': k === tab }, h('span', { html: icon(i) }), l))));
  const area = h('div'); root.append(area);
  await ({ jobs: catalogue, quiz: questionnaire, after: pathways, favs: favsPage })[tab](area);
  root.append(sourceNote());
}

const sourceNote = () => h('div', { class: 'notice', style: { marginTop: '24px' } }, h('span', { html: icon('info') }),
  h('div', {}, h('b', {}, 'À savoir : '), "ces fiches sont des repères généraux pour t'aider à découvrir, pas des promesses. Les formations, les durées et les conditions d'accès évoluent : vérifie toujours sur ", h('a', { href: ONISEP, target: '_blank', rel: 'noopener' }, 'onisep.fr'), ", avec ton professeur principal ou un(e) psychologue de l'Éducation nationale (Psy-EN)."));

// ============ CATALOGUE ============
async function catalogue(area) {
  const st = { q: '', cat: '', lv: '' }, favs = new Set(await getFavJobs());
  const search = h('input', { type: 'search', placeholder: 'Chercher un métier, une qualité, une mission…', 'aria-label': 'Rechercher un métier', oninput: e => { st.q = normalize(e.target.value); draw(); } });
  const lvSel = h('select', { 'aria-label': 'Niveau d\'études', onchange: e => { st.lv = e.target.value; draw(); } }, h('option', { value: '' }, "Tous les niveaux d'études"), Object.entries(LEVELS).map(([k, v]) => h('option', { value: k }, v)));
  const chips = h('div', { class: 'row', role: 'group', 'aria-label': 'Familles de métiers' });
  const list = h('div', { class: 'grid g3', style: { marginTop: '16px' } }), count = h('div', { class: 'muted small', 'aria-live': 'polite' });
  const drawChips = () => { chips.replaceChildren(h('button', { class: 'chip ' + (!st.cat ? 'p' : ''), 'aria-pressed': String(!st.cat), onclick: () => { st.cat = ''; drawChips(); draw(); } }, `Toutes (${JOBS.length})`),
    ...CATS.map(c => h('button', { class: 'chip ' + (st.cat === c.id ? 'p' : ''), 'aria-pressed': String(st.cat === c.id), onclick: () => { st.cat = st.cat === c.id ? '' : c.id; drawChips(); draw(); } }, h('span', { style: { width: '9px', height: '9px', borderRadius: '50%', background: c.col, display: 'inline-block' } }), `${c.n} (${JOBS.filter(j => j.c === c.id).length})`))); };
  const draw = () => {
    const res = JOBS.filter(j => (!st.cat || j.c === st.cat) && (!st.lv || String(j.lv) === st.lv) && (!st.q || normalize([j.n, j.d, j.q.join(' '), j.m.join(' '), cat(j.c).n].join(' ')).includes(st.q)));
    count.textContent = `${res.length} métier(s)`;
    list.replaceChildren(...(res.length ? res.map(j => jobCard(j, favs, draw)) : [h('div', { class: 'empty', style: { gridColumn: '1/-1' } }, 'Aucun métier ne correspond. Essaie un autre mot ou retire un filtre.')]));
  };
  area.append(h('div', { class: 'grid g2' }, search, lvSel), h('div', { style: { marginTop: '12px' } }, chips), h('div', { style: { marginTop: '10px' } }, count), list);
  drawChips(); draw();
}
function jobCard(j, favs, redraw) {
  const c = cat(j.c);
  return h('div', { class: 'card stack', style: { borderTop: `4px solid ${c.col}`, padding: '16px' } },
    h('div', { class: 'row spread' }, h('span', { class: 'chip' }, c.n), h('button', { class: 'btn ghost sm', 'aria-label': (favs.has(j.id) ? 'Retirer des favoris : ' : 'Ajouter aux favoris : ') + j.n, 'aria-pressed': String(favs.has(j.id)), style: { color: favs.has(j.id) ? '#f5a524' : 'var(--muted)' },
      onclick: async e => { const on = await toggleFav(j.id); on ? favs.add(j.id) : favs.delete(j.id); redraw(); } }, h('span', { html: icon('star') }))),
    h('h3', { style: { margin: 0 } }, h('a', { href: '#/orient/job/' + j.id, style: { color: 'inherit' } }, j.n)),
    h('p', { class: 'muted small', style: { margin: 0 } }, j.d),
    h('div', { class: 'row' }, h('span', { class: 'chip p' }, LEVELS[j.lv])), h('a', { class: 'btn sm', href: '#/orient/job/' + j.id, style: { alignSelf: 'flex-start' } }, 'Voir la fiche'));
}

// ============ FICHE MÉTIER ============
function suggestedPaths(j) { // voies d'accès indicatives, déduites du niveau de qualification visé
  if (j.lv <= 3) return ['cap', 'pro', 'app'];
  if (j.lv === 4) return ['pro', 'gt', 'app'];
  if (j.lv === 5) return ['pro', 'gt', 'app'];
  return ['gt'];
}
async function jobPage(root, id) {
  const j = job(id);
  if (!j) { root.append(h('div', { class: 'empty' }, h('h2', {}, 'Métier introuvable'), h('a', { class: 'btn primary', href: '#/orient' }, 'Retour au catalogue'))); return; }
  root.dataset.title = j.n; const c = cat(j.c);
  const favBtn = h('button', { class: 'btn', 'aria-pressed': 'false' }), cmpBtn = h('button', { class: 'btn' });
  const paintFav = async () => { const f = await isFav(id); favBtn.setAttribute('aria-pressed', String(f)); favBtn.replaceChildren(h('span', { html: icon('star') }), f ? 'Dans mes favoris' : 'Ajouter aux favoris'); favBtn.style.color = f ? '#f5a524' : ''; };
  const paintCmp = async () => { const f = (await getCmp()).includes(id); cmpBtn.replaceChildren(h('span', { html: icon('compare') }), f ? 'Retirer du comparateur' : 'Ajouter au comparateur'); };
  favBtn.onclick = async () => { await toggleFav(id); paintFav(); }; cmpBtn.onclick = async () => { const on = await toggleCmp(id); if (on) toast('Ajouté au comparateur', 'ok'); paintCmp(); };
  await paintFav(); await paintCmp();
  await logActivity('orient', 'Fiche métier consultée : ' + j.n, '#/orient/job/' + id);
  const li = arr => h('ul', { style: { margin: 0, paddingLeft: '20px' } }, arr.map(x => h('li', {}, x)));
  root.append(
    h('div', { class: 'crumbs' }, h('a', { href: '#/orient' }, 'ORIENT+'), ' › ', j.n),
    h('div', { class: 'card', style: { borderTop: `5px solid ${c.col}` } }, h('div', { class: 'row', style: { marginBottom: '8px' } }, h('span', { class: 'chip' }, c.n), h('span', { class: 'chip p' }, LEVELS[j.lv])),
      h('h1', { style: { margin: '4px 0 8px' } }, j.n), h('p', {}, j.d), h('div', { class: 'row' }, favBtn, cmpBtn, h('a', { class: 'btn', href: onisepSearch(j.n), target: '_blank', rel: 'noopener' }, h('span', { html: icon('arrow') }), 'Voir sur ONISEP'))),
    h('div', { class: 'grid g2', style: { marginTop: '16px', alignItems: 'start' } },
      h('div', { class: 'card stack' }, h('h3', {}, 'Ce qu\'on fait au quotidien'), li(j.m), h('h3', {}, 'Qualités utiles'), h('div', { class: 'row' }, j.q.map(q => h('span', { class: 'chip p' }, q)))),
      h('div', { class: 'card stack' }, h('h3', {}, 'Comment y accéder'), h('p', { style: { margin: 0 } }, j.e),
        h('h3', {}, 'Voies possibles après la 3ᵉ (indicatif)'), h('div', { class: 'row' }, suggestedPaths(j).map(p => { const pw = PATHWAYS.find(x => x.id === p); return h('a', { class: 'chip', href: '#/orient/after' }, pw.n); })),
        h('p', { class: 'muted small', style: { margin: 0 } }, 'Il existe souvent plusieurs chemins et des passerelles : ces voies sont les plus courantes, pas les seules.'))),
    h('div', { class: 'card', style: { marginTop: '16px' } }, h('h3', {}, 'Dans la même famille'), h('div', { class: 'row' }, JOBS.filter(x => x.c === j.c && x.id !== id).slice(0, 8).map(x => h('a', { class: 'chip', href: '#/orient/job/' + x.id }, x.n)))),
    sourceNote());
}

// ============ QUESTIONNAIRE ============
export function scoreAnswers(ans) { // ans : tableau de 0..3 (ou null) aligné sur QUESTIONS
  const raw = {}, max = {};
  QUESTIONS.forEach(([, cats], i) => cats.forEach(c => { max[c] = (max[c] || 0) + 3; raw[c] = (raw[c] || 0) + (ans[i] || 0); }));
  return CATS.map(c => ({ id: c.id, pct: max[c.id] ? Math.round(raw[c.id] / max[c.id] * 100) : 0 })).sort((a, b) => b.pct - a.pct);
}
async function questionnaire(area) {
  const last = await db.kvGet('orientResult', null);
  const ans = QUESTIONS.map(() => null);
  const body = h('div', { class: 'stack' });
  const showResult = (res, date) => {
    body.replaceChildren();
    const top = res.slice(0, 3), jobsFor = top.flatMap(t => JOBS.filter(j => j.c === t.id).slice(0, 3));
    body.append(h('div', { class: 'card stack' }, h('h2', {}, 'Tes centres d\'intérêt'), date ? h('p', { class: 'muted small' }, 'Résultat du ' + new Date(date).toLocaleDateString('fr-FR')) : null,
      res.slice(0, 6).map((r, i) => { const c = cat(r.id); return h('div', {}, h('div', { class: 'row spread small' }, h('b', {}, c.n), h('span', {}, r.pct + ' %')), h('div', { class: 'progress', role: 'img', 'aria-label': `${c.n} : ${r.pct} %` }, h('i', { style: { width: r.pct + '%', background: c.col } }))); }),
      h('div', { class: 'notice' }, h('span', { html: icon('info') }), "Ce questionnaire donne des pistes de réflexion à partir de tes réponses du moment. Ce n'est pas un test scientifique et il ne décide pas de ton avenir : tes goûts évolueront."),
      h('h3', {}, 'Des métiers à découvrir dans tes familles les plus proches'), h('div', { class: 'grid g3' }, jobsFor.map(j => h('a', { class: 'card flat', href: '#/orient/job/' + j.id, style: { color: 'var(--text)', textDecoration: 'none', borderLeft: `4px solid ${cat(j.c).col}` } }, h('b', {}, j.n), h('div', { class: 'muted small' }, cat(j.c).n)))),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => { ans.fill(null); form(); } }, h('span', { html: icon('refresh') }), 'Refaire le questionnaire'), h('a', { class: 'btn', href: '#/orient/after' }, 'Voir les parcours après la 3ᵉ'))));
  };
  const form = () => {
    body.replaceChildren();
    const bar = h('div', { class: 'progress' }, h('i', { style: { width: '0%' } })), info = h('span', { class: 'small muted' });
    const upd = () => { const n = ans.filter(a => a != null).length; bar.firstChild.style.width = Math.round(n / QUESTIONS.length * 100) + '%'; info.textContent = `${n}/${QUESTIONS.length} réponses`; go.disabled = n < QUESTIONS.length; };
    const go = h('button', { class: 'btn primary', disabled: true, onclick: async () => { const res = scoreAnswers(ans); await db.kvSet('orientResult', { date: Date.now(), res, answers: ans }); await logActivity('orient', 'Questionnaire d\'intérêts terminé', '#/orient/quiz'); toast('Résultat enregistré', 'ok'); showResult(res, Date.now()); window.scrollTo(0, 0); } }, 'Voir mon résultat');
    body.append(h('div', { class: 'card stack' }, h('p', { style: { margin: 0 } }, 'Réponds spontanément, sans te demander ce que « il faut » répondre. Il n\'y a pas de bonne ou de mauvaise réponse.'), h('div', { class: 'row spread' }, info), bar),
      ...QUESTIONS.map(([q], i) => h('fieldset', { class: 'card', style: { margin: 0 } }, h('legend', { style: { fontWeight: 700, padding: '0 6px' } }, `${i + 1}. ${q}`),
        h('div', { class: 'row', style: { marginTop: '8px' } }, ANSWERS.map(([l, v]) => h('label', { class: 'chip', style: { cursor: 'pointer', padding: '7px 14px' } }, h('input', { type: 'radio', name: 'q' + i, value: v, style: { width: 'auto', marginRight: '6px' }, onchange: () => { ans[i] = v; upd(); } }), l))))),
      h('div', { class: 'row' }, go));
    upd();
  };
  area.append(body);
  if (last) { showResult(last.res, last.date); } else form();
}

// ============ PARCOURS APRÈS LA 3ᵉ ============
async function pathways(area) {
  area.append(h('div', { class: 'notice warn' }, h('span', { html: icon('alert') }), h('div', {}, h('b', {}, 'Rappel : '), "le calendrier exact et les règles d'affectation dépendent de ton académie. Ton professeur principal et le(la) Psy-EN te donneront les dates à respecter.")),
    h('div', { class: 'grid g2', style: { margin: '16px 0', alignItems: 'start' } }, PATHWAYS.map(p => h('div', { class: 'card stack', style: { borderTop: `5px solid ${p.col}` } },
      h('h3', { style: { margin: 0 } }, p.n), h('div', { class: 'row' }, h('span', { class: 'chip p' }, p.dur)),
      h('p', { style: { margin: 0 } }, h('b', {}, 'Pour toi si : '), p.for),
      h('details', {}, h('summary', { style: { cursor: 'pointer', fontWeight: 600 } }, 'Le parcours étape par étape'), h('ol', { style: { paddingLeft: '20px' } }, p.steps.map(s => h('li', {}, s)))),
      h('div', { class: 'grid g2' }, h('div', {}, h('b', { style: { color: 'var(--ok)' } }, '＋ Avantages'), h('ul', { style: { margin: '4px 0 0', paddingLeft: '18px' } }, p.pros.map(s => h('li', {}, s)))), h('div', {}, h('b', { style: { color: 'var(--warn)' } }, '− À prévoir'), h('ul', { style: { margin: '4px 0 0', paddingLeft: '18px' } }, p.cons.map(s => h('li', {}, s))))),
      h('details', {}, h('summary', { style: { cursor: 'pointer', fontWeight: 600 } }, 'Bon à savoir'), h('ul', { style: { paddingLeft: '20px' } }, p.info.map(s => h('li', {}, s)))),
      h('div', { class: 'small muted' }, 'Métiers qui y mènent souvent : ', JOBS.filter(j => suggestedPaths(j).includes(p.id)).slice(0, 4).map((j, i) => [i ? ', ' : '', h('a', { href: '#/orient/job/' + j.id }, j.n)]))))),
    h('div', { class: 'card stack' }, h('h3', {}, 'Le calendrier type de la 3ᵉ'), h('div', { class: 'stack' }, CALENDAR.map(([w, t]) => h('div', { class: 'row', style: { alignItems: 'flex-start' } }, h('span', { class: 'chip p', style: { minWidth: '150px', justifyContent: 'center' } }, w), h('span', { style: { flex: 1, minWidth: '200px' } }, t))))));
}

// ============ FAVORIS & COMPARATEUR ============
async function favsPage(area) {
  const draw = async () => {
    area.replaceChildren();
    const favs = await getFavJobs(), cmp = await getCmp();
    area.append(h('div', { class: 'card stack' }, h('h3', {}, 'Mes métiers favoris'),
      favs.length ? favs.map(id => { const j = job(id); return h('div', { class: 'list-item', style: { flexWrap: 'wrap' } }, h('span', { style: { color: '#f5a524' }, html: icon('star') }), h('a', { class: 'grow', href: '#/orient/job/' + id, style: { color: 'inherit', minWidth: '150px', whiteSpace: 'normal' } }, h('b', {}, j.n), h('div', { class: 'muted small' }, cat(j.c).n)),
        h('button', { class: 'btn sm', onclick: async () => { await toggleCmp(id); draw(); } }, cmp.includes(id) ? 'Retirer du comparateur' : 'Comparer'), h('button', { class: 'btn sm ghost', 'aria-label': 'Retirer des favoris : ' + j.n, onclick: async () => { await toggleFav(id); draw(); } }, h('span', { html: icon('x') }))); })
        : h('div', { class: 'empty' }, 'Aucun favori pour l\'instant. Clique sur l\'étoile d\'un métier pour le retrouver ici.', h('div', { style: { marginTop: '10px' } }, h('a', { class: 'btn primary', href: '#/orient' }, 'Parcourir les métiers')))));
    area.append(h('div', { class: 'card stack', style: { marginTop: '16px' } }, h('div', { class: 'row spread' }, h('h3', { style: { margin: 0 } }, `Comparateur (${cmp.length}/${MAXCMP})`), cmp.length ? h('button', { class: 'btn sm', onclick: async () => { await db.kvSet('orientCompare', []); draw(); } }, 'Vider') : null),
      cmp.length < 2 ? h('p', { class: 'muted' }, cmp.length ? 'Ajoute au moins un deuxième métier pour lancer la comparaison.' : 'Ajoute 2 ou 3 métiers (depuis tes favoris ou depuis une fiche) pour les comparer côte à côte.') : compareTable(cmp.map(job)),
      cmp.length === 1 ? h('div', { class: 'chip p' }, job(cmp[0]).n) : null));
  };
  await draw();
}
function compareTable(js) {
  const rows = [['Famille', j => cat(j.c).n], ['Niveau d\'études', j => LEVELS[j.lv]], ['Description', j => j.d], ['Missions', j => h('ul', { style: { margin: 0, paddingLeft: '18px' } }, j.m.map(x => h('li', {}, x)))], ['Qualités utiles', j => j.q.join(', ')], ['Comment y accéder', j => j.e], ['Voies après la 3ᵉ', j => suggestedPaths(j).map(p => PATHWAYS.find(x => x.id === p).n).join(' · ')]];
  return h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'cmp', style: { width: '100%', borderCollapse: 'collapse', minWidth: '560px' } },
    h('thead', {}, h('tr', {}, h('th', { style: { width: '140px' } }), js.map(j => h('th', { style: { textAlign: 'left', padding: '10px', borderBottom: '2px solid var(--border)' } }, h('a', { href: '#/orient/job/' + j.id }, j.n))))),
    h('tbody', {}, rows.map(([l, f]) => h('tr', {}, h('th', { scope: 'row', style: { textAlign: 'left', padding: '10px', verticalAlign: 'top', color: 'var(--muted)', fontSize: '.85rem' } }, l), js.map(j => h('td', { style: { padding: '10px', verticalAlign: 'top', borderBottom: '1px solid var(--border)' } }, f(j))))))));
}
