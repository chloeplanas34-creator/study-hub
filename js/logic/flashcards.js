// Génération de flashcards + répétition espacée (variante SM-2).
import { db } from '../core/db.js';
import { normalize, rankSentences } from './analyze.js';

export const LEVELS = { 1: 'Facile', 2: 'Moyen', 3: 'Difficile' };
const DAY = 86400000;

export function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

function mkCard(courseId, q, a, type, level, concept, source) {
  return { id: courseId + ':' + hash(type + q), courseId, q, a, type, level, concept, source: source || '', created: Date.now(),
    box: 0, reps: 0, lapses: 0, ease: 2.5, interval: 0, due: 0, last: 0, lastGrade: null, history: [] };
}

export function generateCards(course) {
  const k = course.knowledge, id = course.id, cards = [];
  const used = new Set();
  k.definitions.forEach(d => {
    cards.push(mkCard(id, `Qu'est-ce que « ${d.term} » ?`, d.def, 'def', 1, d.term, d.def));
    used.add(d.def);
  });
  k.events.forEach(e => {
    cards.push(mkCard(id, `En quelle année / à quelle date : « ${e.label} » ?`, `${e.date} — ${e.sentence}`, 'date', 2, e.label, e.sentence));
    cards.push(mkCard(id, `Que s'est-il passé en ${e.date} ?`, `${e.label} (${e.date})`, 'date', 3, e.label, e.sentence));
    used.add(e.sentence);
  });
  k.formulas.forEach(f => {
    if (f.name) cards.push(mkCard(id, `Quelle est la formule : « ${f.name} » ?`, f.expr, 'formula', 2, f.name, f.expr));
    const [lhs, rhs] = f.expr.split('=');
    if (rhs && lhs.trim().length < 12) cards.push(mkCard(id, `Complète : ${lhs.trim()} = …${f.name ? `  (${f.name})` : ''}`, f.expr, 'formula', 2, f.name || f.expr, f.expr));
  });
  // textes à trous à partir des phrases importantes qui ne sont pas déjà couvertes
  const ranked = rankSentences(k.sentences, k.keywords, k.definitions, k.events).filter(r => !used.has(r.s) && r.sc > 0).slice(0, 14);
  const kws = k.keywords.slice().sort((a, b) => b.length - a.length);
  for (const { s } of ranked) {
    const w = kws.find(x => new RegExp(`(^|[^\\p{L}])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu').test(s));
    if (!w) continue;
    const q = s.replace(new RegExp(`(^|[^\\p{L}])(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![\\p{L}])`, 'iu'), '$1_____');
    cards.push(mkCard(id, 'Complète : ' + q, w, 'cloze', s.length > 110 ? 3 : 2, w, s));
  }
  const seen = new Set(); return cards.filter(c => !seen.has(c.id) && seen.add(c.id));
}

// ajoute seulement les cartes manquantes (garde l'historique des cartes existantes)
export async function syncCards(course) {
  const existing = new Set((await db.all('cards')).filter(c => c.courseId === course.id).map(c => c.id));
  const fresh = generateCards(course).filter(c => !existing.has(c.id));
  if (fresh.length) await db.putMany('cards', fresh);
  return { added: fresh.length, total: existing.size + fresh.length };
}

export function review(card, grade) { // 0 = à revoir, 1 = hésitant, 2 = je savais, 3 = facile
  const now = Date.now(); const c = { ...card };
  if (grade === 0) { c.lapses++; c.reps = 0; c.interval = 0; c.ease = Math.max(1.3, c.ease - 0.2); c.due = now + 10 * 60000; }
  else {
    if (grade === 1) { c.interval = Math.max(1, Math.round((c.interval || 1) * 1.2)); c.ease = Math.max(1.3, c.ease - 0.15); }
    else if (c.reps === 0) c.interval = grade === 3 ? 3 : 1;
    else if (c.reps === 1) c.interval = grade === 3 ? 6 : 3;
    else c.interval = Math.max(c.interval + 1, Math.round(c.interval * c.ease * (grade === 3 ? 1.3 : 1)));
    if (grade === 3) c.ease += 0.15;
    c.reps++; c.due = startOfDay(now) + c.interval * DAY;
  }
  c.last = now; c.lastGrade = grade; c.box = Math.min(5, Math.floor(Math.log2(c.interval + 1)));
  c.history = [...(c.history || []), { ts: now, grade }].slice(-50);
  return c;
}
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

export const isNew = c => !c.history || c.history.length === 0;
export const isDue = (c, now = Date.now()) => !isNew(c) && c.due <= now;
export const isMastered = c => !isNew(c) && c.interval >= 7 && c.lastGrade >= 2;
export const isWeak = c => !isNew(c) && !isMastered(c) && (c.lastGrade <= 1 || c.lapses >= 2);

export async function reviewsToday() {
  const t0 = startOfDay(Date.now()); const cards = await db.all('cards');
  return cards.reduce((n, c) => n + (c.history || []).filter(h => h.ts >= t0).length, 0);
}
export async function newIntroducedToday() {
  const t0 = startOfDay(Date.now()); const cards = await db.all('cards');
  return cards.filter(c => c.history?.length && c.history[0].ts >= t0).length;
}

// file d'une séance : dues d'abord, puis nouvelles cartes dans la limite quotidienne
export async function buildQueue({ courseId = null, level = 0, size = 20, newPerDay = 10, onlyWeak = false } = {}) {
  let cards = await db.all('cards'); const now = Date.now();
  if (courseId) cards = cards.filter(c => c.courseId === courseId);
  if (level) cards = cards.filter(c => c.level === level);
  if (onlyWeak) return cards.filter(isWeak).sort(() => Math.random() - .5).slice(0, size);
  const due = cards.filter(c => isDue(c, now)).sort((a, b) => a.due - b.due);
  const left = Math.max(0, newPerDay - await newIntroducedToday());
  const news = cards.filter(isNew).sort((a, b) => a.level - b.level || Math.random() - .5).slice(0, left);
  return [...due, ...news].slice(0, size);
}
export async function dueCount(courseId = null) {
  let cards = await db.all('cards'); if (courseId) cards = cards.filter(c => c.courseId === courseId);
  const now = Date.now(); return { due: cards.filter(c => isDue(c, now)).length, fresh: cards.filter(isNew).length, total: cards.length };
}
export { normalize };
