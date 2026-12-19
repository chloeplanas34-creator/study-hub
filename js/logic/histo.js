// Logique HISTOMAP : fond de carte (TopoJSON), projection, découvertes, génération de défis.
import { COUNTRIES, CONTINENTS } from '../data/countries.js';
import { EVENTS, FIGURES, THEMES, ev, fig } from '../data/histo-data.js';
import { normalize } from './analyze.js';
import { shuffle } from '../core/ui.js';
import { db, logActivity } from '../core/db.js';

// ---------- projection équirectangulaire (latitudes 84° N à 58° S : l'Antarctique n'est pas dessiné) ----------
export const W = 1000, LAT_TOP = 84, LAT_BOT = -58, H = W * (LAT_TOP - LAT_BOT) / 360;
export const project = (lon, lat) => [(lon + 180) / 360 * W, (LAT_TOP - lat) / 360 * W];

// ---------- chargement et décodage du fond de carte ----------
let worldP;
export function loadWorld() {
  return worldP ||= fetch(new URL('../../data/world-110m.json', import.meta.url)).then(r => { if (!r.ok) throw new Error('Fond de carte introuvable (' + r.status + ')'); return r.json(); }).then(decode);
}
export function decode(topo) {
  const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate;
  const arcs = topo.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
  const ring = idx => { let pts = []; for (const i of idx) { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; pts = pts.concat(pts.length ? a.slice(1) : a); } return pts; };
  const out = [];
  for (const g of topo.objects.countries.geometries) {
    const key = g.id || g.properties.name, info = COUNTRIES[key];
    const polys = g.type === 'Polygon' ? [g.arcs] : g.arcs;
    const rings = polys.map(p => p.map(ring)); // [polygone][anneau][point lon/lat]
    if (key === '010') continue; // Antarctique : hors du cadre
    let main = null, mainArea = -1; const boxes = [];
    const path = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
    const d = rings.map(poly => poly.map(r => {
      // anneau qui traverse la ligne de changement de date (Russie, Fidji) : on « déplie » les longitudes pour qu'il reste continu,
      // puis on dessine une copie décalée d'un tour de globe pour la partie qui dépasse du cadre.
      const un = [r[0].slice()]; for (let i = 1; i < r.length; i++) { let dl = r[i][0] - r[i - 1][0]; if (dl > 180) dl -= 360; else if (dl < -180) dl += 360; un.push([un[i - 1][0] + dl, r[i][1]]); }
      const pts = un.map(([lo, la]) => project(lo, la));
      if (poly.indexOf(r) === 0) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); const bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], area = (bb[2] - bb[0]) * (bb[3] - bb[1]); boxes.push(bb); if (area > mainArea) { mainArea = area; main = bb; } }
      const maxX = Math.max(...pts.map(p => p[0])), minX = Math.min(...pts.map(p => p[0]));
      return path(pts) + (maxX > W + 0.5 ? path(pts.map(p => [p[0] - W, p[1]])) : '') + (minX < -0.5 ? path(pts.map(p => [p[0] + W, p[1]])) : '');
    }).join('')).join('');
    out.push({ key, name: info?.name || g.properties.name, info, d, main, mainArea, boxes });
  }
  return out;
}

// ---------- découvertes (statistiques réelles d'exploration) ----------
const emptySeen = () => ({ countries: [], events: [], figures: [] });
export const getSeen = async () => ({ ...emptySeen(), ...(await db.kvGet('histoSeen', {})) });
export async function discover(kind, id, label, link) {
  const s = await getSeen(); const list = s[kind];
  if (!list.includes(id)) { list.push(id); await db.kvSet('histoSeen', s); }
  const recent = (await db.all('activity')).filter(a => a.type === 'histo').sort((a, b) => b.ts - a.ts)[0];
  if (!recent || recent.link !== link || Date.now() - recent.ts > 600000) await logActivity('histo', label, link);
}

// ---------- utilitaires ----------
export const eventsByTheme = th => EVENTS.filter(e => !th || e.th === th).sort((a, b) => a.t - b.t);
const eq = (a, b) => normalize(a).replace(/[^a-z0-9]/g, '') === normalize(b).replace(/[^a-z0-9]/g, '');
function lev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
export function sameText(given, expected) { // tolérance d'une faute de frappe sur les mots longs, jamais sur les courts
  const a = normalize(given).replace(/[^a-z0-9]/g, ''), b = normalize(expected).replace(/[^a-z0-9]/g, '');
  if (!a) return false; if (a === b) return true; return b.length >= 7 && lev(a, b) <= 1;
}
const pick = (arr, n, rnd) => shuffle(arr, rnd).slice(0, n);

// ---------- défis ----------
export const KINDS = {
  capitals: { n: 'Capitales', d: 'Associe un pays à sa capitale.', icon: 'map' },
  locate: { n: 'Localise sur la carte', d: 'Clique sur le pays demandé.', icon: 'compass' },
  dates: { n: 'Dates clés', d: "Retrouve l'année d'un événement.", icon: 'clock' },
  order: { n: 'Remets dans l\'ordre', d: 'Classe des événements du plus ancien au plus récent.', icon: 'time' },
  who: { n: 'Qui suis-je ?', d: 'Devine le personnage à partir d\'indices.', icon: 'star' },
  link: { n: 'Qui a fait quoi ?', d: "Associe un événement à un acteur de l'histoire.", icon: 'compare' },
};
export const LEVELS = { easy: 'Facile', medium: 'Moyen', hard: 'Difficile' };

const quizCountries = () => Object.values(COUNTRIES).filter(c => c.quiz);
export function countrySizeRank(world) { // classement des pays par taille apparente sur la carte
  return world.filter(c => c.info?.quiz && c.main).sort((a, b) => b.mainArea - a.mainArea).map(c => c.key);
}
const ASKABLE_YEAR = EVENTS.filter(e => !['shoah', 'stalingrad'].includes(e.id));
const surnameIn = (f, text) => f.name.split(/[\s()]+/).filter(w => w.length > 3 && !/^(de|du|des|le|la)$/i.test(w)).some(w => normalize(text).includes(normalize(w)));

export function buildChallenge(kind, level, { n = 10, world = null, rnd = Math.random } = {}) {
  const qs = [];
  if (kind === 'capitals') {
    const pool = quizCountries();
    for (const c of pick(pool, n, rnd)) {
      const same = pool.filter(x => x.key !== c.key && (level === 'easy' ? x.cont !== c.cont : x.cont === c.cont));
      if (level === 'hard') qs.push({ type: 'text', prompt: `Quelle est la capitale de ${c.name} ?`, answer: c.capital, explain: `La capitale de ${c.name} est ${c.capital}.` });
      else if (level === 'medium' && rnd() < 0.5) { const wrong = pick(same, 3, rnd).map(x => x.name); qs.push({ type: 'mcq', prompt: `${c.capital} est la capitale de quel pays ?`, options: shuffle([c.name, ...wrong], rnd), answer: c.name, explain: `${c.capital} est la capitale de ${c.name}.` }); }
      else { const wrong = pick(same, 3, rnd).map(x => x.capital); qs.push({ type: 'mcq', prompt: `Quelle est la capitale de ${c.name} ?`, options: shuffle([c.capital, ...wrong], rnd), answer: c.capital, explain: `La capitale de ${c.name} est ${c.capital}.` }); }
    }
  } else if (kind === 'locate') {
    const rank = world ? countrySizeRank(world) : quizCountries().map(c => c.key);
    const pool = rank.slice(0, level === 'easy' ? 35 : level === 'medium' ? 90 : rank.length).filter(k => COUNTRIES[k]);
    for (const k of pick(pool, n, rnd)) qs.push({ type: 'map', prompt: `Clique sur : ${COUNTRIES[k].name}`, answer: k, explain: `${COUNTRIES[k].name} (${CONTINENTS[COUNTRIES[k].cont]}), capitale : ${COUNTRIES[k].capital}.` });
  } else if (kind === 'dates') {
    for (const e of pick(ASKABLE_YEAR, n, rnd)) {
      const gap = level === 'easy' ? [6, 25] : [1, 5];
      const wrong = new Set(); let guard = 0;
      while (wrong.size < 3 && guard++ < 200) { const d = Math.round(gap[0] + rnd() * (gap[1] - gap[0])) * (rnd() < 0.5 ? -1 : 1); const y = e.y + d; if (y !== e.y && y > 1850 && y < 2030) wrong.add(y); }
      if (level === 'hard') qs.push({ type: 'text', numeric: true, prompt: `En quelle année : « ${e.title} » ?`, answer: String(e.y), explain: `${e.title} : ${e.date}.`, ref: e.id });
      else qs.push({ type: 'mcq', prompt: `En quelle année : « ${e.title} » ?`, options: shuffle([e.y, ...wrong], rnd).map(String), answer: String(e.y), explain: `${e.title} : ${e.date}.`, ref: e.id });
    }
  } else if (kind === 'order') {
    const size = level === 'easy' ? 3 : level === 'medium' ? 4 : 5;
    const pool = EVENTS.filter(e => !['shoah', 'stalingrad', 'defaite1940', 'appel1940'].includes(e.id));
    for (let i = 0; i < Math.min(n, 5); i++) {
      let items = [], guard = 0;
      do { items = pick(pool, size, rnd).sort((a, b) => a.t - b.t); guard++; }
      while (guard < 100 && items.some((e, j) => j && (e.t - items[j - 1].t < (level === 'easy' ? 3 : level === 'medium' ? 1 : 0.3))));
      qs.push({ type: 'order', prompt: 'Classe ces événements du plus ancien au plus récent :', items: shuffle(items.map(e => e.id), rnd), answer: items.map(e => e.id), explain: items.map(e => `${e.date} : ${e.title}`).join(' → ') });
    }
  } else if (kind === 'who') {
    const clues = level === 'easy' ? 3 : level === 'medium' ? 2 : 1;
    for (const f of pick(FIGURES, n, rnd)) {
      const facts = f.facts.filter(t => !surnameIn(f, t)).slice(0, clues); if (!facts.length) continue;
      const wrong = pick(FIGURES.filter(x => x.id !== f.id && (level === 'easy' ? x.country !== f.country : x.country === f.country || rnd() < 0.5)), 3, rnd).map(x => x.name);
      qs.push({ type: 'mcq', prompt: 'Qui suis-je ? ' + (level === 'easy' ? `(${f.country}, ${f.b}-${f.d}) ` : '') + facts.join(' · '), options: shuffle([f.name, ...wrong], rnd), answer: f.name, explain: `${f.name} (${f.b}-${f.d}) : ${f.role}.`, ref: f.id });
    }
  } else if (kind === 'link') {
    const pool = EVENTS.filter(e => e.figs.length);
    for (const e of pick(pool, n, rnd)) {
      const good = fig(e.figs[Math.floor(rnd() * e.figs.length)]);
      const wrong = pick(FIGURES.filter(x => !e.figs.includes(x.id)), 3, rnd);
      qs.push({ type: 'mcq', prompt: `Qui est associé à : « ${e.title} » (${e.y}) ?`, options: shuffle([good.name, ...wrong.map(x => x.name)], rnd), answer: good.name, explain: `${good.name} : ${good.role}. ${e.title} : ${e.date}.`, ref: e.id });
    }
  }
  return qs;
}
export const checkAnswer = (q, given) => {
  if (q.type === 'order') return JSON.stringify(given) === JSON.stringify(q.answer);
  if (q.type === 'text') return q.numeric ? String(given).trim() === q.answer : sameText(given, q.answer);
  return given === q.answer;
};
export async function saveHistoResult(kind, level, score, total) {
  const all = await db.kvGet('histoResults', []); all.push({ ts: Date.now(), kind, level, score, total });
  await db.kvSet('histoResults', all.slice(-100)); await logActivity('histo', `Défi HISTOMAP : ${KINDS[kind].n} (${LEVELS[level]}) ${score}/${total}`, '#/histomap/challenges');
}
export { THEMES, EVENTS, FIGURES, ev, fig, COUNTRIES, CONTINENTS };
