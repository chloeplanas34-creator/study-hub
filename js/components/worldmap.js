// Composant « carte du monde » : SVG interactif (zoom molette/pincement/boutons, déplacement souris/doigt/clavier, calques).
import { h, icon } from '../core/ui.js';
import { W, H, project, loadWorld } from '../logic/histo.js';
import { COUNTRIES, CONT_COLORS, CONTINENTS } from '../data/countries.js';
import { THEMES } from '../data/histo-data.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); kids.forEach(c => c && e.append(c)); return e; };
const MAXZ = 40;

export async function createMap(container, opts = {}) {
  const { names = true, onCountry = () => { }, onEvent = () => { }, height = null } = opts;
  const world = await loadWorld();
  const layers = { borders: true, continents: false, capitals: false, names: false, events: false, grid: false, ...(opts.layers || {}) };
  let vb = { x: 0, y: 0, w: W, h: H }, events = [], markers = [], selected = null;

  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'wm-svg', role: 'application', 'aria-label': opts.label || 'Carte du monde interactive. Flèches pour se déplacer, plus et moins pour zoomer.', preserveAspectRatio: 'xMidYMid meet' });
  const ocean = s('rect', { x: -200, y: -200, width: W + 400, height: H + 400, class: 'wm-ocean' });
  const gGrid = s('g', { class: 'wm-grid' }), gLand = s('g', { class: 'wm-land' }), gCap = s('g', { class: 'wm-cap' }), gNames = s('g', { class: 'wm-names' }), gEv = s('g', { class: 'wm-ev' });
  svg.append(ocean, gLand, gGrid, gCap, gNames, gEv);
  const paths = new Map();
  for (const c of world) {
    const p = s('path', { d: c.d, 'data-k': c.key, class: 'wm-c', 'fill-rule': 'evenodd' });
    paths.set(c.key, p); gLand.append(p);
  }
  // repères : équateur, tropiques, cercles polaires, méridien de Greenwich
  const grid = [[0, 'Équateur'], [23.44, 'Tropique du Cancer'], [-23.44, 'Tropique du Capricorne'], [66.56, 'Cercle polaire arctique'], [-66.56, null]];
  for (const [lat, label] of grid) { if (lat < -58) continue; const y = project(0, lat)[1]; gGrid.append(s('line', { x1: 0, x2: W, y1: y, y2: y, class: lat === 0 ? 'eq' : '' })); if (label) { const t = s('text', { x: 6, y: y - 4, class: 'gl' }); t.textContent = label; t.dataset.base = 10; gGrid.append(t); } }
  const mx = project(0, 0)[0]; gGrid.append(s('line', { x1: mx, x2: mx, y1: 0, y2: H, class: 'mer' })); const mt = s('text', { x: mx + 4, y: 14, class: 'gl' }); mt.textContent = 'Méridien de Greenwich'; mt.dataset.base = 10; gGrid.append(mt);

  // capitales
  const capEls = [];
  for (const c of Object.values(COUNTRIES)) { if (!c.capital) continue; const [x, y] = project(c.lon, c.lat); const dot = s('circle', { cx: x, cy: y, class: 'cap-dot' }), t = s('text', { x, y, class: 'cap-t' }); t.textContent = c.capital; gCap.append(dot, t); capEls.push({ dot, t, x, y }); }
  // noms de pays
  const nameEls = [];
  for (const c of world) { if (!c.main || !c.info) continue; const t = s('text', { class: 'nm-t', x: (c.main[0] + c.main[2]) / 2, y: (c.main[1] + c.main[3]) / 2 }); t.textContent = c.name; gNames.append(t); nameEls.push({ t, wUnits: c.main[2] - c.main[0], len: c.name.length }); }

  // ----- événements (éventail en pixels écran pour les lieux voisins) -----
  function setEvents(list) {
    gEv.replaceChildren(); markers = []; events = list;
    const groups = {};
    list.forEach(e => { const [x, y] = project(e.lon, e.lat); const k = Math.round(e.lat / 2) + ',' + Math.round(e.lon / 2); (groups[k] ||= []).push({ e, x, y }); });
    for (const g of Object.values(groups)) g.forEach((m, i) => {
      const ring = Math.ceil(i / 6), ang = i ? (i - 1) % 6 / 6 * Math.PI * 2 + ring : 0, off = i ? [Math.cos(ang) * ring * 13, Math.sin(ang) * ring * 13] : [0, 0];
      const el = s('g', { class: 'ev-m', tabindex: 0, role: 'button', 'aria-label': `${m.e.title}, ${m.e.date}` });
      const c = s('circle', { fill: THEMES[m.e.th].col, class: 'ev-c' }); el.append(c, s('title', {}, document.createTextNode(`${m.e.date} — ${m.e.title}`)));
      el.addEventListener('click', ev => { ev.stopPropagation(); onEvent(m.e); }); el.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onEvent(m.e); } });
      gEv.append(el); markers.push({ el, c, x: m.x, y: m.y, off, e: m.e });
    });
    layout();
  }

  // ----- affichage selon le niveau de zoom -----
  const upp = () => vb.w / (svg.clientWidth || 800); // unités de carte par pixel écran
  function layout() {
    const u = upp(), z = W / vb.w;
    svg.style.setProperty('--u', u);
    gLand.classList.toggle('cont', layers.continents); gLand.classList.toggle('noborder', !layers.borders);
    gGrid.style.display = layers.grid ? '' : 'none'; gCap.style.display = layers.capitals ? '' : 'none'; gNames.style.display = layers.names ? '' : 'none'; gEv.style.display = layers.events ? '' : 'none';
    gLand.style.setProperty('--sw', (0.6 * u).toFixed(3));
    gGrid.querySelectorAll('text').forEach(t => t.setAttribute('font-size', (t.dataset.base * u).toFixed(2)));
    gGrid.querySelectorAll('line').forEach(l => l.setAttribute('stroke-width', (1.1 * u).toFixed(3)));
    if (layers.capitals) capEls.forEach(({ dot, t, x, y }) => { const visible = x > vb.x - 20 && x < vb.x + vb.w + 20 && y > vb.y - 20 && y < vb.y + vb.h + 20; dot.style.display = t.style.display = visible ? '' : 'none'; if (!visible) return; dot.setAttribute('r', (2.6 * u).toFixed(3)); t.setAttribute('font-size', (10.5 * u).toFixed(3)); t.setAttribute('x', x + 5 * u); t.setAttribute('y', y + 3.5 * u); t.style.display = z >= 2.2 ? '' : 'none'; });
    if (layers.names) nameEls.forEach(({ t, wUnits, len }) => { const show = wUnits / u > len * 6.2 + 6; t.style.display = show ? '' : 'none'; if (show) t.setAttribute('font-size', (11 * u).toFixed(3)); });
    if (layers.events) markers.forEach(m => { m.el.setAttribute('transform', `translate(${m.x + m.off[0] * u} ${m.y + m.off[1] * u})`); m.c.setAttribute('r', (5.5 * u).toFixed(3)); m.c.setAttribute('stroke-width', (2 * u).toFixed(3)); });
    zoomLabel.textContent = (z < 10 ? z.toFixed(1) : Math.round(z)) + '×';
  }
  const apply = () => { svg.setAttribute('viewBox', `${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`); layout(); };
  const R = () => (svg.clientHeight && svg.clientWidth) ? svg.clientHeight / svg.clientWidth : H / W;
  const full = () => ({ x: 0, w: W, h: W * R(), y: (H - W * R()) / 2 });
  const clamp = () => { vb.w = Math.max(W / MAXZ, Math.min(W, vb.w)); vb.h = vb.w * R(); vb.x = Math.max(-vb.w * .25, Math.min(W - vb.w * .75, vb.x)); vb.y = vb.h >= H ? (H - vb.h) / 2 : Math.max(-vb.h * .25, Math.min(H - vb.h * .75, vb.y)); };
  function zoomAt(f, px, py) { // f > 1 : zoom avant ; (px, py) en unités carte
    const nw = Math.max(W / MAXZ, Math.min(W, vb.w / f)), r = nw / vb.w;
    vb.x = px - (px - vb.x) * r; vb.y = py - (py - vb.y) * r; vb.w = nw; vb.h = nw * R(); clamp(); apply();
  }
  const toMap = (cx, cy) => { const r = svg.getBoundingClientRect(), k = Math.min(r.width / vb.w, r.height / vb.h), ox = (r.width - vb.w * k) / 2, oy = (r.height - vb.h * k) / 2; return [vb.x + (cx - r.left - ox) / k, vb.y + (cy - r.top - oy) / k]; };
  function animateTo(t) { const from = { ...vb }, t0 = performance.now(); const step = now => { const p = Math.min(1, (now - t0) / 350), e = 1 - Math.pow(1 - p, 3); vb = { x: from.x + (t.x - from.x) * e, y: from.y + (t.y - from.y) * e, w: from.w + (t.w - from.w) * e, h: from.h + (t.h - from.h) * e }; apply(); if (p < 1) raf = requestAnimationFrame(step); }; cancelAnimationFrame(raf); raf = requestAnimationFrame(step); }
  let raf = 0;
  const reset = () => animateTo(full());
  function zoomToBox(x0, y0, x1, y1, pad = 1.8) { const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let w = Math.max((x1 - x0) * pad, 30); const hh = Math.max((y1 - y0) * pad, 20); w = Math.max(w, hh / R()); w = Math.min(W, Math.max(W / MAXZ, w)); animateTo({ x: cx - w / 2, y: cy - w * R() / 2, w, h: w * R() }); }

  // ----- interactions -----
  const ptrs = new Map(); let drag = null, pinch = null, moved = false;
  svg.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = false; if (ptrs.size === 1) drag = { x: e.clientX, y: e.clientY, vx: vb.x, vy: vb.y }; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; drag = null; } });
  svg.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2 && pinch) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); const [mx2, my2] = toMap((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); if (pinch.d > 0) zoomAt(d / pinch.d, mx2, my2); pinch.d = d; moved = true; return; }
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!moved && Math.hypot(dx, dy) < 5) return; if (!moved) { moved = true; svg.setPointerCapture?.(e.pointerId); svg.classList.add('grab'); } const u = upp(); vb.x = drag.vx - dx * u; vb.y = drag.vy - dy * u; clamp(); apply(); }
  });
  const end = e => { const wasMoved = moved; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) { drag = null; svg.classList.remove('grab'); } else if (ptrs.size === 1) { const [p] = [...ptrs.values()]; drag = { x: p[0], y: p[1], vx: vb.x, vy: vb.y }; } if (e.type === 'pointerup' && !wasMoved) { const p = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.wm-c'); if (p && !e.target.closest('.ev-m')) onCountry(p.dataset.k); } };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', e => { e.preventDefault(); const [mx2, my2] = toMap(e.clientX, e.clientY); zoomAt(Math.exp(-e.deltaY * 0.0016), mx2, my2); }, { passive: false });
  svg.addEventListener('dblclick', e => { const [mx2, my2] = toMap(e.clientX, e.clientY); zoomAt(2, mx2, my2); });
  const wrap = h('div', { class: 'wm', tabindex: 0, style: height ? { height } : {} });
  wrap.addEventListener('keydown', e => {
    if (e.target.closest('.ev-m')) return; const st = vb.w * 0.15;
    if (e.key === 'ArrowLeft') vb.x -= st; else if (e.key === 'ArrowRight') vb.x += st; else if (e.key === 'ArrowUp') vb.y -= st; else if (e.key === 'ArrowDown') vb.y += st;
    else if (e.key === '+' || e.key === '=') return zoomAt(1.5, vb.x + vb.w / 2, vb.y + vb.h / 2); else if (e.key === '-') return zoomAt(1 / 1.5, vb.x + vb.w / 2, vb.y + vb.h / 2); else if (e.key === '0') return reset(); else return;
    e.preventDefault(); clamp(); apply();
  });
  // infobulle de survol (désactivée quand les noms doivent rester secrets, ex. défi de localisation)
  const tip = h('div', { class: 'wm-tip', hidden: true });
  if (names) {
    svg.addEventListener('pointerover', e => { const p = e.target.closest?.('.wm-c'); if (!p) return; const c = COUNTRIES[p.dataset.k]; tip.textContent = c ? c.name : p.dataset.k; tip.hidden = false; });
    svg.addEventListener('pointermove', e => { if (tip.hidden) return; const r = wrap.getBoundingClientRect(); tip.style.left = Math.min(r.width - 120, e.clientX - r.left + 12) + 'px'; tip.style.top = (e.clientY - r.top + 14) + 'px'; });
    svg.addEventListener('pointerout', e => { if (e.target.closest?.('.wm-c')) tip.hidden = true; });
  }
  const zoomLabel = h('span', { class: 'small', 'aria-live': 'off' }, '1×');
  const btn = (ic, label, fn) => h('button', { class: 'btn sm', 'aria-label': label, title: label, onclick: fn }, h('span', { html: icon(ic) }));
  const ctr = h('div', { class: 'wm-ctrl noprint' }, btn('plus', 'Zoom avant', () => zoomAt(1.6, vb.x + vb.w / 2, vb.y + vb.h / 2)), h('button', { class: 'btn sm', 'aria-label': 'Zoom arrière', title: 'Zoom arrière', onclick: () => zoomAt(1 / 1.6, vb.x + vb.w / 2, vb.y + vb.h / 2) }, '−'), btn('refresh', 'Vue d\'ensemble', reset), zoomLabel);
  wrap.append(svg, ctr, tip); container.append(wrap);
  new ResizeObserver(() => { vb.h = vb.w * R(); apply(); }).observe(wrap);

  // ----- API -----
  function paint() { for (const [k, p] of paths) { const c = COUNTRIES[k]; p.style.fill = layers.continents ? CONT_COLORS[c?.cont || ''] : ''; } }
  paint(); vb = full(); apply();
  return {
    el: wrap, world,
    setLayers(o) { Object.assign(layers, o); paint(); layout(); },
    layers: () => ({ ...layers }),
    setEvents,
    mark(key, cls) { const p = paths.get(key); if (p) p.classList.add(cls); },
    clearMarks() { paths.forEach(p => p.classList.remove('sel', 'ok', 'bad', 'target')); },
    select(key) { if (selected) paths.get(selected)?.classList.remove('sel'); selected = key; paths.get(key)?.classList.add('sel'); },
    zoomToCountry(key) { const c = world.find(x => x.key === key); if (c?.main) zoomToBox(...c.main, key === '643' || key === '840' || key === '124' ? 1.2 : 1.8); },
    zoomToPoint(lat, lon, factor = 6) { const [x, y] = project(lon, lat), w = W / factor; animateTo({ x: x - w / 2, y: y - w * R() / 2, w, h: w * R() }); },
    reset,
    pulseEvent(id) { const m = markers.find(m => m.e.id === id); if (m) { m.el.classList.add('pulse'); setTimeout(() => m.el.classList.remove('pulse'), 2000); m.el.focus?.({ preventScroll: true }); } },
  };
}
