// Génération de quiz à partir du cours. Chaque question garde sa source (phrase du cours) pour la correction.
import { db } from '../core/db.js';
import { shuffle } from '../core/ui.js';
import { normalize, shorten } from './analyze.js';
import { hash } from './flashcards.js';

export const QTYPES = {
  qcm: 'QCM', vf: 'Vrai ou faux', short: 'Réponse courte', open: 'Question de réflexion', assoc: 'Association', order: 'Remise en ordre',
};

const pick = (arr, n, rnd) => shuffle(arr, rnd).slice(0, n);
function numericDistractors(year, rnd) {
  const y = parseInt(year); const set = new Set(); const deltas = [1, 2, 3, 5, 10, 20, 50, 100];
  let guard = 0; while (set.size < 3 && guard++ < 40) { const d = deltas[Math.floor(rnd() * deltas.length)] * (rnd() < .5 ? -1 : 1); if (y + d > 0 && y + d !== y) set.add(y + d); }
  return [...set].map(String);
}

// pool = {definitions, events} agrégés d'autres cours pour compléter les distracteurs
export function buildQuestions(course, types, pool = { definitions: [] }, rnd = Math.random) {
  const k = course.knowledge, cid = course.id, qs = [];
  const mk = (type, key, o) => qs.push({ id: hash(cid + type + key), courseId: cid, type, ...o });
  const defs = k.definitions, others = [...defs, ...(pool.definitions || [])];
  const termOptions = (d) => {
    const alt = pick(others.filter(x => normalize(x.term) !== normalize(d.term)), 3, rnd).map(x => x.term);
    return alt.length >= 3 ? shuffle([d.term, ...alt], rnd) : null;
  };

  if (types.includes('qcm')) {
    defs.forEach(d => { const o = termOptions(d); if (!o) return;
      const masked = d.def.replace(new RegExp(d.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '…');
      mk('qcm', 'def' + d.term, { prompt: `Quel terme correspond à : « ${shorten(masked, 200)} » ?`, options: o, answer: o.indexOf(d.term), explain: d.def, concept: d.term }); });
    k.events.forEach(e => { const opts = shuffle([e.date, ...numericDistractors(e.date, rnd)], rnd); if (/\s/.test(e.date) || e.date.includes('–')) return;
      mk('qcm', 'ev' + e.date + e.label, { prompt: `En quelle année : « ${shorten(e.label, 160)} » ?`, options: opts, answer: opts.indexOf(e.date), explain: e.sentence, concept: e.label }); });
  }
  if (types.includes('vf')) {
    defs.forEach((d, i) => { const other = others.find(x => normalize(x.term) !== normalize(d.term) && x.body !== d.body); const wrong = rnd() < .5 && other;
      if (wrong) mk('vf', 'd' + d.term, { prompt: `Vrai ou faux : « ${d.term} ${other.def.replace(other.term, '').trim().replace(/^[:\s]+/, '')} »`, options: ['Vrai', 'Faux'], answer: 1, explain: `Faux : ${d.def}`, concept: d.term });
      else mk('vf', 't' + d.term, { prompt: `Vrai ou faux : « ${shorten(d.def, 220)} »`, options: ['Vrai', 'Faux'], answer: 0, explain: `Vrai : ${d.def}`, concept: d.term }); });
    k.events.forEach(e => { if (/\s/.test(e.date) || e.date.includes('–')) return; const bad = rnd() < .5; const y = bad ? numericDistractors(e.date, rnd)[0] : e.date;
      mk('vf', 'e' + e.date + e.label, { prompt: `Vrai ou faux : « ${shorten(e.label, 150)} » a eu lieu en ${y}.`, options: ['Vrai', 'Faux'], answer: bad ? 1 : 0, explain: `${bad ? 'Faux' : 'Vrai'} : ${e.sentence}`, concept: e.label }); });
  }
  if (types.includes('short')) {
    defs.forEach(d => mk('short', d.term, { prompt: `Donne le terme défini ici : « ${shorten(d.def.replace(new RegExp(d.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '…'), 200)} »`, answer: d.term, explain: d.def, concept: d.term }));
    k.formulas.filter(f => f.name).forEach(f => mk('short', 'f' + f.expr, { prompt: `Écris la formule : « ${f.name} »`, answer: f.expr, explain: `${f.name} : ${f.expr}`, concept: f.name, formula: true }));
    k.events.forEach(e => { if (/\s/.test(e.date) || e.date.includes('–')) return; mk('short', 'e' + e.date, { prompt: `En quelle année : « ${shorten(e.label, 160)} » ?`, answer: e.date, explain: e.sentence, concept: e.label }); });
  }
  if (types.includes('open')) {
    defs.forEach(d => mk('open', d.term, { prompt: `Explique avec tes propres mots : « ${d.term} ».`, model: d.def, concept: d.term }));
    k.sections.filter(s => s.heading && s.sentences.length > 1).forEach(s => mk('open', 's' + s.heading, { prompt: `Que retiens-tu de la partie « ${s.heading} » ?`, model: s.sentences.slice(0, 3).join(' '), concept: s.heading }));
  }
  if (types.includes('assoc') && defs.length >= 3) {
    const groups = Math.floor(defs.length / 3);
    for (let g = 0; g < Math.min(groups, 4); g++) { const set = shuffle(defs, rnd).slice(0, 4); if (set.length < 3) continue;
      mk('assoc', 'g' + g + set.map(x => x.term).join(), { prompt: 'Associe chaque terme à sa définition.', pairs: set.map(d => ({ left: d.term, right: shorten(d.body.replace(/^(?:est|sont|désigne|désignent)\s+/i, ''), 110) })), explain: set.map(d => d.def).join('\n'), concept: set.map(d => d.term).join(', ') }); }
  }
  if (types.includes('order')) {
    const ev = k.events.filter(e => !e.date.includes('–') || true);
    if (ev.length >= 4) for (let g = 0; g < 2; g++) { const set = shuffle(ev, rnd).slice(0, Math.min(5, ev.length)).sort((a, b) => a.key - b.key);
      if (new Set(set.map(s => s.key)).size === set.length) mk('order', 'o' + g + set.map(s => s.date).join(), { prompt: 'Remets ces événements dans l\'ordre chronologique.', items: set.map(e => shorten(e.label, 100)), explain: set.map(e => `${e.date} : ${e.label}`).join('\n'), concept: 'Chronologie' }); }
    const secs = k.sections.filter(s => s.heading); if (secs.length >= 4 && !ev.length) mk('order', 'sec', { prompt: 'Remets les parties du cours dans l\'ordre.', items: secs.slice(0, 5).map(s => s.heading), explain: secs.slice(0, 5).map((s, i) => `${i + 1}. ${s.heading}`).join('\n'), concept: 'Plan du cours' });
  }
  const seen = new Set(); return qs.filter(q => !seen.has(q.id) && seen.add(q.id));
}

// choisit en priorité les questions les moins souvent posées → évite de répéter toujours les mêmes
export async function pickQuiz(course, types, count, pool) {
  const all = buildQuestions(course, types, pool);
  const seen = (await db.kvGet('quizSeen:' + course.id, {}));
  const bag = shuffle(all).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0));
  // mélange les types : on prend en tournant entre les types
  const byType = {}; bag.forEach(q => (byType[q.type] ||= []).push(q));
  const out = []; while (out.length < count && Object.values(byType).some(a => a.length)) for (const t of Object.keys(byType)) { const q = byType[t].shift(); if (q && out.length < count) out.push(q); }
  const q = shuffle(out); q.forEach(x => seen[x.id] = (seen[x.id] || 0) + 1); await db.kvSet('quizSeen:' + course.id, seen);
  return { questions: q, available: all.length };
}

export function checkShort(q, given) {
  const a = normalize(q.answer).replace(/[^\p{L}\p{N}=+\-*/^×÷ ]/gu, '').replace(/\s+/g, ' ').trim();
  const g = normalize(given).replace(/[^\p{L}\p{N}=+\-*/^×÷ ]/gu, '').replace(/\s+/g, ' ').trim();
  if (!g) return false; if (a === g) return true;
  if (q.formula) return a.replace(/ /g, '') === g.replace(/ /g, '');
  const stripA = a.replace(/^(?:le|la|les|l|un|une|des) /, ''), stripG = g.replace(/^(?:le|la|les|l|un|une|des) /, '');
  if (stripA === stripG) return true;
  return stripA.length > 5 && lev(stripA, stripG) <= 1;
}
function lev(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 1) return 9; const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }

// enregistre le résultat et met à jour les « notions » (maîtrisées / à revoir)
export async function saveResult(course, mode, details) {
  const score = details.filter(d => d.ok === true).length, total = details.length;
  const partial = details.filter(d => d.ok === 'partial').length;
  const res = { id: 'qr' + Date.now().toString(36), courseId: course.id, ts: Date.now(), mode, score, partial, total, details: details.map(d => ({ concept: d.concept, ok: d.ok, type: d.type })) };
  await db.put('quizResults', res);
  for (const d of details) { if (!d.concept) continue; const id = course.id + '|' + hash(d.concept);
    const c = (await db.get('concepts', id)) || { id, courseId: course.id, concept: d.concept, right: 0, wrong: 0, last: 0 };
    if (d.ok === true) c.right++; else if (d.ok === false) c.wrong++; c.last = Date.now(); await db.put('concepts', c); }
  return res;
}
