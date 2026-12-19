// Supports visuels générés localement en SVG : carte mentale, schéma, frise, BD, fiche visuelle, comparaison, illustration.
// Principe : 1) buildSpec() extrait du cours un « spec » JSON (textes = phrases du cours, raccourcies sans changer le sens)
//            2) render(spec, style) dessine le SVG. Les textes restent de vrais textes éditables (jamais des pixels).
import { esc } from '../core/ui.js';
import { shorten, wrap, rankSentences, normalize } from './analyze.js';

export const TYPES = {
  mindmap: { label: 'Carte mentale', icon: 'tree', hint: 'Branches reliées autour du thème' },
  schema: { label: 'Schéma explicatif', icon: 'steps', hint: 'Étapes enchaînées' },
  timeline: { label: 'Frise chronologique', icon: 'time', hint: 'Dates et événements' },
  comic: { label: 'Bande dessinée', icon: 'comic', hint: 'La leçon en petites scènes' },
  fiche: { label: 'Fiche visuelle', icon: 'file', hint: "Poster d'essentiel à retenir" },
  compare: { label: 'Comparaison', icon: 'compare', hint: 'Deux notions en parallèle' },
  illustration: { label: 'Illustration', icon: 'image', hint: 'Une notion et ses points clés' },
};
const PAL = ['#6d4aff', '#3b82f6', '#14b8a6', '#f59e0b', '#ec4899', '#22c55e'];
const tint = (c, a = '22') => c + a;

export const STYLES = {
  info: { label: 'Infographie colorée', bg: '#f4f5fd', font: "'Segoe UI',Inter,Arial,sans-serif", ink: '#1c1a3a', pal: PAL,
    strong: c => ({ fill: c, stroke: 'none', sw: 0, text: '#fff', r: 18 }), soft: c => ({ fill: tint(c, '1c'), stroke: c, sw: 2, text: '#1c1a3a', r: 16 }) },
  hand: { label: 'Dessin à la main', bg: '#fffdf6', font: "'Segoe Print','Bradley Hand','Comic Sans MS',cursive", ink: '#2b2b3a', pal: ['#e4572e', '#2e86ab', '#4c9f70', '#d49a00', '#a14da0', '#3d5a80'], rough: true,
    strong: c => ({ fill: tint(c, '55'), stroke: '#2b2b3a', sw: 2.6, text: '#2b2b3a', r: 16 }), soft: c => ({ fill: '#fff', stroke: '#2b2b3a', sw: 2, text: '#2b2b3a', r: 12 }) },
  comic: { label: 'Bande dessinée', bg: '#fff3c4', font: "'Comic Sans MS','Chalkboard SE','Segoe UI',sans-serif", ink: '#111', pal: ['#ef476f', '#118ab2', '#06d6a0', '#ffb703', '#8338ec', '#fb5607'], hard: true,
    strong: c => ({ fill: c, stroke: '#111', sw: 4, text: '#fff', r: 6 }), soft: c => ({ fill: '#fff', stroke: '#111', sw: 3.5, text: '#111', r: 6 }) },
  real: { label: 'Illustration réaliste', bg: '#eef2f8', font: "Georgia,'Times New Roman',serif", ink: '#1d2433', pal: ['#34506b', '#7a5c3e', '#3f7d58', '#8c4a4a', '#5b4b8a', '#2f7f86'], shadow: true,
    strong: (c, i) => ({ fill: `url(#g${i % 6})`, stroke: 'none', sw: 0, text: '#fff', r: 14 }), soft: c => ({ fill: '#ffffff', stroke: '#c9d1dc', sw: 1.2, text: '#1d2433', r: 12 }) },
  mini: { label: 'Schéma minimaliste', bg: '#ffffff', font: "system-ui,'Segoe UI',Arial,sans-serif", ink: '#222', pal: ['#222', '#444', '#666', '#333', '#555', '#777'],
    strong: () => ({ fill: '#222', stroke: 'none', sw: 0, text: '#fff', r: 3 }), soft: () => ({ fill: 'none', stroke: '#444', sw: 1.4, text: '#222', r: 3 }) },
  notebook: { label: 'Carnet de révision', bg: '#fffef9', font: "'Segoe Print','Bradley Hand','Comic Sans MS',cursive", ink: '#27408b', pal: ['#ffe066', '#a5d8ff', '#b2f2bb', '#ffc9c9', '#d0bfff', '#ffd8a8'], lined: true,
    strong: c => ({ fill: c, stroke: 'none', sw: 0, text: '#27408b', r: 4 }), soft: c => ({ fill: tint(c, '88'), stroke: 'none', sw: 0, text: '#27408b', r: 4 }) },
};

export const DETAIL = { 1: { label: 'Synthétique', len: 70, leaves: 1 }, 2: { label: 'Normal', len: 120, leaves: 2 }, 3: { label: 'Détaillé', len: 190, leaves: 3 } };

/* ---------- 1. SPEC ---------- */
const hasTerm = (s, t) => normalize(s).includes(normalize(t));
export function notionList(k) {
  const l = [...k.definitions.map(d => d.term), ...k.sections.map(s => s.heading).filter(Boolean), ...k.keywords.map(w => w[0].toUpperCase() + w.slice(1))];
  const seen = new Set(); return l.filter(x => { const n = normalize(x); if (seen.has(n)) return false; seen.add(n); return true; });
}
const topSentences = (k, n) => rankSentences(k.sentences, k.keywords, k.definitions, k.events).slice(0, n).sort((a, b) => a.i - b.i).map(x => x.s);
const evenly = (arr, n) => arr.length <= n ? arr : Array.from({ length: n }, (_, i) => arr[Math.round(i * (arr.length - 1) / (n - 1))]);

export function buildSpec(course, type, { detail = 2, qty = 6, a = null, b = null } = {}) {
  const k = course.knowledge, D = DETAIL[detail], L = D.len, title = course.title;
  const need = (cond, msg) => cond ? null : { error: msg };
  switch (type) {
    case 'mindmap': {
      let branches = [];
      const secs = k.sections.filter(s => s.heading && s.sentences.length);
      if (secs.length >= 2) branches = secs.slice(0, qty).map(s => ({ label: shorten(s.heading, 40), leaves: rankSentences(s.sentences, k.keywords, k.definitions, k.events).slice(0, D.leaves).map(x => shorten(x.s, L)) }));
      else if (k.definitions.length >= 2) branches = k.definitions.slice(0, qty).map(d => ({ label: shorten(d.term, 40), leaves: [shorten(d.body.replace(/^(?:est|sont)\s+/i, ''), L)] }));
      else branches = k.keywords.slice(0, qty).map(w => ({ label: w, leaves: k.sentences.filter(s => hasTerm(s, w)).slice(0, D.leaves).map(s => shorten(s, L)) })).filter(b => b.leaves.length);
      return need(branches.length >= 2, "Le cours n'a pas assez de parties ou de définitions pour une carte mentale.") || { type, title, branches };
    }
    case 'timeline': {
      const ev = evenly(k.events, Math.max(3, qty + 2));
      return need(ev.length >= 2, "Il faut au moins 2 dates dans le cours pour créer une frise.") || { type, title, events: ev.map(e => ({ date: e.date, label: shorten(e.label, L) })) };
    }
    case 'schema': {
      let steps; const secs = k.sections.filter(s => s.heading && s.sentences.length);
      if (secs.length >= 2) steps = secs.slice(0, qty + 1).map(s => ({ title: shorten(s.heading, 38), text: shorten(s.sentences[0], L) }));
      else steps = topSentences(k, qty).map((s, i) => ({ title: `Étape ${i + 1}`, text: shorten(s, L) }));
      return need(steps.length >= 2, "Le cours n'a pas assez de contenu pour un schéma en étapes.") || { type, title, steps };
    }
    case 'compare': {
      if (!a || !b) return { error: 'Choisis deux notions à comparer.' };
      const pts = t => k.sentences.filter(s => hasTerm(s, t));
      const A = pts(a), B = pts(b), both = A.filter(s => B.includes(s));
      const onlyA = A.filter(s => !both.includes(s)), onlyB = B.filter(s => !both.includes(s));
      if (!onlyA.length && !onlyB.length && !both.length) return { error: `Le cours ne dit rien sur « ${a} » ni « ${b} ».` };
      return { type, title: `${a} / ${b}`, a: { name: a, points: onlyA.slice(0, qty).map(s => shorten(s, L)) }, b: { name: b, points: onlyB.slice(0, qty).map(s => shorten(s, L)) }, common: both.slice(0, 3).map(s => shorten(s, L)),
        warn: (!onlyA.length || !onlyB.length) ? "Une des deux notions est peu décrite dans le cours : complète le cours ou corrige les textes." : null };
    }
    case 'fiche': {
      const blocks = [];
      if (k.definitions.length) blocks.push({ kind: 'Définitions', items: k.definitions.slice(0, qty).map(d => `${d.term} : ${shorten(d.body.replace(/^(?:est|sont)\s+/i, ''), L)}`) });
      if (k.events.length) blocks.push({ kind: 'Dates', items: evenly(k.events, Math.min(qty, k.events.length)).map(e => `${e.date} — ${shorten(e.label, L)}`) });
      if (k.formulas.length) blocks.push({ kind: 'Formules', items: k.formulas.slice(0, qty).map(f => (f.name ? f.name + ' : ' : '') + f.expr) });
      blocks.push({ kind: "À retenir", items: topSentences(k, Math.min(qty, 5)).map(s => shorten(s, L)) });
      return need(k.sentences.length >= 2, 'Pas assez de contenu.') || { type, title, blocks: blocks.filter(b => b.items.length) };
    }
    case 'comic': {
      const items = [];
      k.definitions.slice(0, qty).forEach(d => items.push({ caption: d.term, speech: shorten(d.def, L + 20) }));
      if (items.length < Math.min(4, qty)) k.events.slice(0, qty - items.length).forEach(e => items.push({ caption: e.date, speech: shorten(e.sentence, L + 20) }));
      if (items.length < Math.min(4, qty)) topSentences(k, qty - items.length).forEach((s, i) => items.push({ caption: `Point ${items.length + 1}`, speech: shorten(s, L + 20) }));
      const panels = items.slice(0, Math.min(qty, 8));
      return need(panels.length >= 2, 'Pas assez de contenu pour une bande dessinée.') || { type, title, panels };
    }
    case 'illustration': {
      const notion = a || k.definitions[0]?.term || k.sections.find(s => s.heading)?.heading || k.keywords[0];
      if (!notion) return { error: 'Choisis une notion.' };
      const d = k.definitions.find(x => normalize(x.term) === normalize(notion));
      let pts = k.sentences.filter(s => hasTerm(s, notion)).map(s => shorten(s, L));
      const sec = k.sections.find(s => s.heading && normalize(s.heading) === normalize(notion)); if (sec) pts = [...sec.sentences.map(s => shorten(s, L)), ...pts];
      pts = [...new Set(pts)].slice(0, qty);
      return need(pts.length >= 1, `Le cours ne contient rien sur « ${notion} ».`) || { type, title: notion, subtitle: d ? shorten(d.body.replace(/^(?:est|sont)\s+/i, ''), 120) : title, callouts: pts, subject: course.subject };
    }
  }
  return { error: 'Type inconnu' };
}

/* ---------- 2. RENDU ---------- */
function ctx(styleKey) {
  const S = STYLES[styleKey] || STYLES.info; const col = i => S.pal[i % S.pal.length];
  const R = (x, y, w, h, a, extra = '') => {
    const filt = S.rough ? ' filter="url(#rough)"' : S.shadow ? ' filter="url(#shadow)"' : '';
    const sh = S.hard ? `<rect x="${x + 6}" y="${y + 6}" width="${w}" height="${h}" rx="${a.r}" fill="#111"/>` : '';
    return `${sh}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${a.r}" fill="${a.fill}" stroke="${a.stroke}" stroke-width="${a.sw}"${filt} ${extra}/>`;
  };
  const TXT = (x, y, w, text, size = 17, o = {}) => { // retourne {svg,h}
    const cw = size * (o.cw || 0.53), lines = wrap(String(text), Math.max(6, Math.floor(w / cw))), lh = size * 1.28;
    const anchor = o.anchor || 'start', ax = anchor === 'middle' ? x + w / 2 : x;
    const svg = `<text x="${ax}" y="${y + size}" font-size="${size}" font-weight="${o.weight || 400}" fill="${o.fill || S.ink}" text-anchor="${anchor}">${lines.map((l, i) => `<tspan x="${ax}" dy="${i ? lh : 0}">${esc(l)}</tspan>`).join('')}</text>`;
    return { svg, h: lines.length * lh };
  };
  return { S, col, R, TXT };
}
function frame(styleKey, W, H, body, title) {
  const { S } = ctx(styleKey);
  const grads = S.shadow ? S.pal.map((c, i) => `<linearGradient id="g${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".85"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('') : '';
  const defs = `<defs>${S.rough ? '<filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3.5"/></filter>' : ''}${S.shadow ? '<filter id="shadow" x="-10%" y="-10%" width="125%" height="135%"><feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="#1d2433" flood-opacity=".22"/></filter>' : ''}${grads}${S.lined ? `<pattern id="lines" width="40" height="34" patternUnits="userSpaceOnUse"><path d="M0 33.5H40" stroke="#bcd3f2" stroke-width="1.5"/></pattern>` : ''}</defs>`;
  const bg = `<rect width="${W}" height="${H}" fill="${S.bg}"/>${S.lined ? `<rect width="${W}" height="${H}" fill="url(#lines)"/><path d="M60 0V${H}" stroke="#f4a5a5" stroke-width="2"/>` : ''}`;
  const head = headBanner(styleKey, W, title);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="${S.font.replace(/"/g, "'")}" role="img" aria-label="${esc(title)}">${defs}${bg}${head}${body}</svg>`;
}
function headBanner(styleKey, W, title) {
  const { S, col, TXT } = ctx(styleKey); const t = TXT(0, 0, W - 160, title, 34, { weight: 800, anchor: 'middle', fill: styleKey === 'info' || styleKey === 'comic' ? '#fff' : S.ink, cw: .56 });
  const h = Math.max(80, t.h + 36);
  const base = styleKey === 'info' ? `<rect width="${W}" height="${h}" fill="url(#hg)"/>` : styleKey === 'comic' ? `<rect width="${W}" height="${h}" fill="${col(0)}" stroke="#111" stroke-width="5"/>` : styleKey === 'mini' ? `<path d="M40 ${h}H${W - 40}" stroke="#222" stroke-width="2"/>` : '';
  const grad = styleKey === 'info' ? '<defs><linearGradient id="hg" x1="0" x2="1"><stop offset="0" stop-color="#6d4aff"/><stop offset="1" stop-color="#14b8a6"/></linearGradient></defs>' : '';
  return `${grad}${base}<g transform="translate(80 18)">${t.svg}</g>`;
}
const HEAD = (styleKey, W, title) => { const { TXT } = ctx(styleKey); return Math.max(80, TXT(0, 0, W - 160, title, 34, { cw: .56 }).h + 36) + 24; };

function renderMindmap(sp, st) {
  const { S, col, R, TXT } = ctx(st); const W = 1500, top = HEAD(st, W, sp.title), cx = W / 2;
  const left = [], right = []; sp.branches.forEach((b, i) => (i % 2 ? left : right).push({ b, i }));
  const LW = 340, size = 19;
  const lay = side => { let y = top + 20; return side.map(({ b, i }) => {
    const leaves = b.leaves.map(l => TXT(0, 0, LW - 24, l, size)); const lh = leaves.map(t => t.h + 20);
    const total = lh.reduce((a, c) => a + c, 0) + (leaves.length - 1) * 10; const item = { b, i, y0: y, leaves, lh, total: Math.max(total, 64) }; y += item.total + 28; return item; }); };
  const L = lay(left), Rr = lay(right); const H = Math.max(...[...L, ...Rr].map(x => x.y0 + x.total), top + 360) + 40;
  const cy = (H + top) / 2; let out = '';
  const draw = (items, dir) => items.forEach(it => {
    const bx = cx + dir * 265, by = it.y0 + it.total / 2, c = col(it.i);
    out += `<path d="M${cx} ${cy} C${cx + dir * 100} ${cy} ${bx - dir * 100} ${by} ${bx - dir * 85} ${by}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`;
    const lt = TXT(0, 0, 150, it.b.label, 18, { weight: 700, anchor: 'middle' }), bh = Math.max(46, lt.h + 20), a = S.strong(c, it.i);
    out += R(bx - 85, by - bh / 2, 170, bh, a); out += `<g transform="translate(${bx - 75} ${by - lt.h / 2})">${TXT(0, 0, 150, it.b.label, 18, { weight: 700, anchor: 'middle', fill: a.text }).svg}</g>`;
    let y = it.y0 + (it.total - (it.lh.reduce((s, v) => s + v, 0) + (it.leaves.length - 1) * 10)) / 2;
    it.leaves.forEach((t, j) => { const lx = cx + dir * 575 - LW / 2, a2 = S.soft(c, it.i), hh = it.lh[j];
      out += `<path d="M${bx + dir * 85} ${by} C${bx + dir * 120} ${by} ${lx + (dir > 0 ? 0 : LW) - dir * 30} ${y + hh / 2} ${lx + (dir > 0 ? 0 : LW)} ${y + hh / 2}" fill="none" stroke="${c}" stroke-width="2.5"/>`;
      out += R(lx, y, LW, hh, a2) + `<g transform="translate(${lx + 12} ${y + 10})">${TXT(0, 0, LW - 24, it.b.leaves[j], size, { fill: a2.text }).svg}</g>`; y += hh + 10; });
  });
  draw(L, -1); draw(Rr, 1);
  const ct = TXT(0, 0, 190, sp.title, 20, { weight: 800, anchor: 'middle' }), a = S.strong(col(0), 0), chh = Math.max(80, ct.h + 30);
  out += R(cx - 105, cy - chh / 2, 210, chh, { ...a, r: Math.min(a.r + 14, 40) }) + `<g transform="translate(${cx - 95} ${cy - ct.h / 2})">${TXT(0, 0, 190, sp.title, 20, { weight: 800, anchor: 'middle', fill: a.text }).svg}</g>`;
  return frame(st, W, H, out, sp.title);
}

function renderTimeline(sp, st) {
  const { S, col, R, TXT } = ctx(st); const W = 1100, top = HEAD(st, W, sp.title), cx = W / 2; let y = top + 20, out = ''; const startY = y;
  const rows = sp.events.map((e, i) => { const t = TXT(0, 0, 400, e.label, 18), h = Math.max(70, t.h + 28), r = { e, i, y, h }; y += h + 26; return r; });
  const H = y + 30; out += `<path d="M${cx} ${startY - 10}V${H - 30}" stroke="${S.ink}" stroke-width="5" stroke-linecap="round" opacity=".55"/>`;
  rows.forEach(({ e, i, y: yy, h }) => { const dir = i % 2 ? -1 : 1, c = col(i), a = S.soft(c, i), bx = dir > 0 ? cx + 48 : cx - 48 - 440, my = yy + h / 2;
    out += `<circle cx="${cx}" cy="${my}" r="14" fill="${c}" stroke="${S.ink}" stroke-width="3"/>`;
    const dt = TXT(0, 0, 150, e.date, 22, { weight: 800, anchor: dir > 0 ? 'end' : 'start', fill: S.pal === PAL ? c : S.ink }), dx = dir > 0 ? cx - 190 : cx + 40;
    out += `<g transform="translate(${dx} ${my - dt.h / 2})">${dt.svg}</g>`;
    out += R(bx, yy, 440, h, a) + `<g transform="translate(${bx + 20} ${yy + 14})">${TXT(0, 0, 400, e.label, 18, { fill: a.text }).svg}</g>`; });
  return frame(st, W, H, out, sp.title);
}

function renderSchema(sp, st) {
  const { S, col, R, TXT } = ctx(st); const W = 1200, top = HEAD(st, W, sp.title), per = 3, bw = 320, gap = (W - 80 - per * bw) / (per - 1); let out = '', y = top + 20;
  const rows = []; for (let i = 0; i < sp.steps.length; i += per) rows.push(sp.steps.slice(i, i + per));
  rows.forEach((row, r) => { const items = row.map(s => ({ s, t: TXT(0, 0, bw - 40, s.text, 16), tt: TXT(0, 0, bw - 70, s.title, 19, { weight: 700 }) }));
    const h = Math.max(...items.map(x => x.t.h + x.tt.h + 44)); const rev = false;
    items.forEach((it, j) => { const idx = r * per + j, x = 40 + j * (bw + gap), c = col(idx), a = S.soft(c, idx), a2 = S.strong(c, idx);
      out += R(x, y, bw, h, a) + `<circle cx="${x + 26}" cy="${y + 28}" r="18" fill="${c}" stroke="${S.ink}" stroke-width="${S.hard ? 3 : 0}"/><text x="${x + 26}" y="${y + 34}" font-size="18" font-weight="800" text-anchor="middle" fill="${st === 'notebook' ? '#27408b' : '#fff'}">${idx + 1}</text>`;
      out += `<g transform="translate(${x + 52} ${y + 14})">${TXT(0, 0, bw - 70, it.s.title, 19, { weight: 700, fill: a.text }).svg}</g><g transform="translate(${x + 20} ${y + 24 + it.tt.h + 8})">${TXT(0, 0, bw - 40, it.s.text, 16, { fill: a.text }).svg}</g>`;
      if (j < items.length - 1) out += `<path d="M${x + bw + 8} ${y + h / 2}H${x + bw + gap - 8}" stroke="${S.ink}" stroke-width="3" marker-end="url(#ar)"/>`; });
    if (r < rows.length - 1) out += `<path d="M${40 + (items.length - 1) * (bw + gap) + bw / 2} ${y + h + 6}V${y + h + 30}H${40 + bw / 2}V${y + h + 52}" fill="none" stroke="${S.ink}" stroke-width="3" stroke-dasharray="6 6" marker-end="url(#ar)"/>`;
    y += h + (r < rows.length - 1 ? 60 : 0); });
  const H = y + 50, mk = `<defs><marker id="ar" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${S.ink}"/></marker></defs>`;
  return frame(st, W, H, mk + out, sp.title);
}

function renderCompare(sp, st) {
  const { S, col, R, TXT } = ctx(st); const W = 1200, top = HEAD(st, W, sp.title), cw = 540; let out = '';
  const colm = (side, x, c, i) => { const a = S.strong(c, i), hd = TXT(0, 0, cw - 40, side.name, 26, { weight: 800, anchor: 'middle', fill: a.text }), hh = Math.max(64, hd.h + 28);
    out += R(x, top + 10, cw, hh, a) + `<g transform="translate(${x + 20} ${top + 10 + (hh - hd.h) / 2})">${hd.svg}</g>`; let y = top + hh + 30;
    (side.points.length ? side.points : ["(rien d'écrit sur cette notion dans le cours)"]).forEach((p, j) => { const t = TXT(0, 0, cw - 40, p, 17), h = t.h + 26, a2 = S.soft(c, i);
      out += R(x, y, cw, h, a2) + `<g transform="translate(${x + 20} ${y + 13})">${TXT(0, 0, cw - 40, p, 17, { fill: a2.text, weight: side.points.length ? 400 : 400 }).svg}</g>`; y += h + 12; }); return y; };
  const y1 = colm(sp.a, 40, col(0), 0), y2 = colm(sp.b, W - 40 - cw, col(1), 1); let y = Math.max(y1, y2) + 10;
  out += `<text x="${W / 2}" y="${top + 52}" font-size="28" font-weight="800" text-anchor="middle" fill="${S.ink}">VS</text>`;
  if (sp.common?.length) { const a = S.soft(col(2), 2); out += `<text x="${W / 2}" y="${y + 20}" font-size="20" font-weight="700" text-anchor="middle" fill="${S.ink}">Points communs</text>`; y += 34;
    sp.common.forEach(p => { const t = TXT(0, 0, W - 140, p, 17), h = t.h + 26; out += R(40, y, W - 80, h, a) + `<g transform="translate(60 ${y + 13})">${TXT(0, 0, W - 140, p, 17, { fill: a.text }).svg}</g>`; y += h + 12; }); }
  return frame(st, W, y + 30, out, sp.title);
}

function renderFiche(sp, st) {
  const { S, col, R, TXT } = ctx(st); const W = 1200, top = HEAD(st, W, sp.title), cw = 548; const colsY = [top + 10, top + 10]; let out = '';
  sp.blocks.forEach((b, bi) => { const c = col(bi), a = S.soft(c, bi), a2 = S.strong(c, bi); const items = b.items.map(it => TXT(0, 0, cw - 52, it, 16));
    const h = 54 + items.reduce((s, t) => s + t.h + 10, 0) + 12; const ci = colsY[0] <= colsY[1] ? 0 : 1, x = 40 + ci * (cw + 24), y = colsY[ci];
    out += R(x, y, cw, h, a) + R(x, y, cw, 46, { ...a2, r: a2.r }) + `<text x="${x + 20}" y="${y + 31}" font-size="21" font-weight="800" fill="${a2.text}">${esc(b.kind)}</text>`;
    let yy = y + 58; b.items.forEach((it, j) => { out += `<circle cx="${x + 24}" cy="${yy + 11}" r="4.5" fill="${c}"/><g transform="translate(${x + 40} ${yy})">${TXT(0, 0, cw - 52, it, 16, { fill: a.text }).svg}</g>`; yy += items[j].h + 10; });
    colsY[ci] = y + h + 20; });
  return frame(st, W, Math.max(...colsY) + 20, out, sp.title);
}

function person(x, y, c, S, face) { // petit personnage : tête, corps, yeux
  return `<g transform="translate(${x} ${y})"><rect x="-26" y="34" width="52" height="64" rx="14" fill="${c}" stroke="${S.ink}" stroke-width="3"/><circle cx="0" cy="12" r="26" fill="#ffe0bd" stroke="${S.ink}" stroke-width="3"/><circle cx="-9" cy="8" r="3.2" fill="${S.ink}"/><circle cx="9" cy="8" r="3.2" fill="${S.ink}"/>${face === 'o' ? `<ellipse cx="0" cy="24" rx="5" ry="6" fill="${S.ink}"/>` : `<path d="M-10 22Q0 31 10 22" fill="none" stroke="${S.ink}" stroke-width="3" stroke-linecap="round"/>`}</g>`;
}
function renderComic(sp, st) {
  const { S, col, R, TXT } = ctx(st); const W = 1200, top = HEAD(st, W, sp.title), pw = 560, ph = 360; let out = '';
  sp.panels.forEach((p, i) => { const x = 40 + (i % 2) * (pw + 40), y = top + 10 + Math.floor(i / 2) * (ph + 30), c = col(i);
    out += R(x, y, pw, ph, { fill: '#fff', stroke: S.ink, sw: S.hard ? 5 : 3, r: S.hard ? 4 : 14 });
    out += `<rect x="${x + 4}" y="${y + 4}" width="${pw - 8}" height="${ph - 8}" rx="6" fill="${c}" opacity=".16"/>`;
    const cap = TXT(0, 0, 300, p.caption, 18, { weight: 800, fill: '#111' }); out += `<rect x="${x + 12}" y="${y + 12}" width="${Math.min(340, cap.h > 0 ? 330 : 100)}" height="${cap.h + 14}" fill="#ffd23f" stroke="${S.ink}" stroke-width="2.5"/><g transform="translate(${x + 22} ${y + 18})">${cap.svg}</g>`;
    const sp2 = TXT(0, 0, pw - 280, p.speech, 16, { fill: '#111' }), bh = sp2.h + 30, by = y + 70;
    out += `<rect x="${x + 20}" y="${by}" width="${pw - 240}" height="${Math.min(bh, ph - 100)}" rx="22" fill="#fff" stroke="${S.ink}" stroke-width="3"/><path d="M${x + pw - 222} ${by + 30}l34 30l-40 -4z" fill="#fff" stroke="${S.ink}" stroke-width="3"/><rect x="${x + pw - 226}" y="${by + 22}" width="8" height="30" fill="#fff"/>`;
    out += `<g transform="translate(${x + 40} ${by + 15})">${sp2.svg}</g>`;
    out += person(x + pw - 140, y + ph - 130, '#6d4aff', S, 'smile') + `<text x="${x + pw - 140}" y="${y + ph - 14}" font-size="13" text-anchor="middle" fill="${S.ink}">Prof</text>`;
    out += person(x + 70, y + ph - 130, col(i + 2), S, i % 2 ? 'o' : 'smile') + `<text x="${x + 70}" y="${y + ph - 14}" font-size="13" text-anchor="middle" fill="${S.ink}">Élève</text>`;
    out += `<text x="${x + 130}" y="${y + ph - 120}" font-size="34">${['💡', '❓', '✏️', '👀'][i % 4]}</text>`; });
  return frame(st, W, top + 10 + Math.ceil(sp.panels.length / 2) * (ph + 30) + 10, out, sp.title);
}

const PICTO = {
  'Mathématiques': i => `<path d="M-40 40V-40L40 40Z" fill="none" stroke="${i}" stroke-width="6" stroke-linejoin="round"/><path d="M-40 20h20v20" fill="none" stroke="${i}" stroke-width="5"/>`,
  'Histoire': i => `<path d="M-46 -22L0 -48L46 -22Z M-36 -14V34M-12 -14V34M12 -14V34M36 -14V34M-46 40H46" fill="none" stroke="${i}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`,
  'Géographie': i => `<circle r="44" fill="none" stroke="${i}" stroke-width="6"/><ellipse rx="18" ry="44" fill="none" stroke="${i}" stroke-width="5"/><path d="M-44 0H44M-36 -22H36M-36 22H36" stroke="${i}" stroke-width="4" fill="none"/>`,
  'SVT': i => `<path d="M-38 38C-44 -20 0 -46 44 -44C46 0 22 40 -38 38Z M-38 38L12 -10" fill="none" stroke="${i}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`,
  'Physique-Chimie': i => `<g fill="none" stroke="${i}" stroke-width="5"><ellipse rx="46" ry="16"/><ellipse rx="46" ry="16" transform="rotate(60)"/><ellipse rx="46" ry="16" transform="rotate(120)"/></g><circle r="8" fill="${i}"/>`,
  'Français': i => `<path d="M0 -30V38M0 -30C-14 -40 -34 -40 -46 -34V30C-34 24 -14 24 0 38C14 24 34 24 46 30V-34C34 -40 14 -40 0 -30Z" fill="none" stroke="${i}" stroke-width="6" stroke-linejoin="round"/>`,
  'Technologie': i => `<circle r="22" fill="none" stroke="${i}" stroke-width="6"/><g stroke="${i}" stroke-width="10" stroke-linecap="round"><path d="M0 -44V-32M0 44V32M-44 0H-32M44 0H32M-31 -31l8 8M31 31l-8 -8M-31 31l8 -8M31 -31l-8 8"/></g>`,
  'EMC': i => `<path d="M0 -44V40M-40 40H40M-36 -22H36M-36 -22L-50 10H-22ZM36 -22L22 10H50Z" fill="none" stroke="${i}" stroke-width="5" stroke-linejoin="round"/>`,
};
const BULB = i => `<path d="M-18 24h36M-12 38h24M-30 -14a30 30 0 1160 0c0 14-12 20-14 38h-32c-2-18-14-24-14-38z" fill="none" stroke="${i}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;

function renderIllustration(sp, st) {
  const { S, col, R, TXT } = ctx(st); const W = 1200, top = HEAD(st, W, sp.title), cw = 400; let out = '';
  const items = sp.callouts.map(t => ({ t, tx: TXT(0, 0, cw - 36, t, 17) })); const left = [], right = []; items.forEach((it, i) => (i % 2 ? left : right).push(it));
  const col2 = (arr, dir) => { let y = top + 30; return arr.map(it => { const h = it.tx.h + 28, r = { ...it, y, h }; y += h + 22; return r; }); };
  const L = col2(left, -1), Rr = col2(right, 1), cyBase = Math.max(...[...L, ...Rr].map(x => x.y + x.h), top + 380), cy = (top + cyBase) / 2, H = cyBase + 150, cx = W / 2;
  const a = S.strong(col(0), 0);
  const draw = (arr, dir) => arr.forEach((it, j) => { const x = dir > 0 ? W - 40 - cw : 40, c = col(j + (dir > 0 ? 1 : 2)), a2 = S.soft(c, j);
    out += `<path d="M${dir > 0 ? x : x + cw} ${it.y + it.h / 2} Q${cx + dir * 150} ${it.y + it.h / 2} ${cx + dir * 100} ${cy}" fill="none" stroke="${c}" stroke-width="3.5" stroke-dasharray="${S.rough ? '2 8' : '0'}" stroke-linecap="round"/>`;
    out += R(x, it.y, cw, it.h, a2) + `<g transform="translate(${x + 18} ${it.y + 14})">${TXT(0, 0, cw - 36, it.t, 17, { fill: a2.text }).svg}</g>`; });
  draw(L, -1); draw(Rr, 1);
  out += `<circle cx="${cx}" cy="${cy}" r="108" fill="${st === 'mini' ? '#fff' : tint(col(0), '30')}" stroke="${S.ink}" stroke-width="${st === 'mini' ? 1.6 : 4}"/>`;
  out += `<g transform="translate(${cx} ${cy - 18}) scale(1.1)">${(PICTO[sp.subject] || BULB)(S.ink)}</g>`;
  const nt = TXT(0, 0, 200, sp.title, 20, { weight: 800, anchor: 'middle' }); out += `<g transform="translate(${cx - 100} ${cy + 52})">${nt.svg}</g>`;
  const sub = TXT(0, 0, W - 120, sp.subtitle, 16, { anchor: 'middle', fill: S.ink }); out += `<g transform="translate(60 ${H - 110})">${sub.svg}</g>`;
  out += `<text x="${W - 40}" y="${H - 12}" font-size="12" text-anchor="end" fill="${S.ink}" opacity=".55">Schéma généré localement — pictogramme du domaine, textes tirés du cours</text>`;
  return frame(st, W, H, out, sp.title === sp.subtitle ? sp.title : sp.title);
}

export function render(spec, style = 'info') {
  switch (spec.type) {
    case 'mindmap': return renderMindmap(spec, style); case 'timeline': return renderTimeline(spec, style);
    case 'schema': return renderSchema(spec, style); case 'compare': return renderCompare(spec, style);
    case 'fiche': return renderFiche(spec, style); case 'comic': return renderComic(spec, style);
    case 'illustration': return renderIllustration(spec, style);
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>';
}

// liste à plat des textes d'un spec, pour le correcteur (on édite les champs, le rendu est refait)
export function textFields(spec) {
  const f = []; const add = (label, obj, key) => f.push({ label, get: () => obj[key], set: v => obj[key] = v });
  add('Titre', spec, 'title');
  spec.branches?.forEach((b, i) => { add(`Branche ${i + 1}`, b, 'label'); b.leaves.forEach((_, j) => add(`  ↳ détail ${j + 1}`, b.leaves, j)); });
  spec.events?.forEach((e, i) => { add(`Date ${i + 1}`, e, 'date'); add(`Événement ${i + 1}`, e, 'label'); });
  spec.steps?.forEach((s, i) => { add(`Étape ${i + 1} — titre`, s, 'title'); add(`Étape ${i + 1} — texte`, s, 'text'); });
  if (spec.a) { add('Notion A', spec.a, 'name'); spec.a.points.forEach((_, i) => add(`A — point ${i + 1}`, spec.a.points, i)); add('Notion B', spec.b, 'name'); spec.b.points.forEach((_, i) => add(`B — point ${i + 1}`, spec.b.points, i)); spec.common?.forEach((_, i) => add(`Commun ${i + 1}`, spec.common, i)); }
  spec.blocks?.forEach((b, i) => b.items.forEach((_, j) => add(`${b.kind} ${j + 1}`, b.items, j)));
  spec.panels?.forEach((p, i) => { add(`Case ${i + 1} — légende`, p, 'caption'); add(`Case ${i + 1} — bulle`, p, 'speech'); });
  if (spec.callouts) { add('Sous-titre', spec, 'subtitle'); spec.callouts.forEach((_, i) => add(`Point ${i + 1}`, spec.callouts, i)); }
  return f;
}

export function svgToPng(svgString, scale = 1.5) {
  return new Promise((res, rej) => {
    const m = svgString.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/); const w = +m[1], h = +m[2];
    const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale; const g = c.getContext('2d'); g.scale(scale, scale); g.drawImage(img, 0, 0, w, h); c.toBlob(b => b ? res(b) : rej(new Error('Export PNG impossible')), 'image/png'); };
    img.onerror = () => rej(new Error('Export PNG impossible')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgString);
  });
}
