// Analyse locale d'un cours (sans IA) : structure, définitions, dates, formules, mots-clés.
// Tout ce qui est produit est extrait du texte du cours : rien n'est inventé.

const STOP = new Set(('le la les un une des du de d l et ou mais donc or ni car que qui quoi dont où ce cet cette ces se sa son ses leur leurs mon ma mes ton ta tes notre nos votre vos ' +
  'il elle ils elles on nous vous je tu y en au aux à dans par pour sur sous avec sans entre vers chez est sont était étaient être été a ont avait avaient avoir fait font faire peut peuvent ' +
  'plus moins très aussi comme si ne pas non oui tout tous toute toutes autre autres même mêmes ainsi alors puis cela ceci celui celle ceux celles lors quand lorsque après avant depuis ' +
  'pendant selon cependant afin ici là bien donc encore déjà peu beaucoup chaque plusieurs certains certaines quelques sera seront serait soit sont fut furent doit doivent permet permettent ' +
  'cours chapitre leçon exemple notamment également ensuite enfin d\'abord première premier deuxième second').split(/\s+/));

export const MONTHS = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre';
const MONTH_RE = MONTHS.split(' ').join('|');
const YEAR = '(?:1[0-9]{3}|20[0-3][0-9])';

export const SUBJECTS = {
  'Mathématiques': 'équation fonction triangle théorème pythagore thalès angle périmètre aire volume fraction probabilité statistique moyenne médiane racine puissance développer factoriser inconnue géométrie cercle droite vecteur nombre premier proportionnalité',
  'Français': 'verbe sujet complément nature fonction proposition subordonnée narrateur poème figure métaphore comparaison roman récit auteur texte conjugaison imparfait passé temps adjectif adverbe narration',
  'Histoire': 'guerre révolution empire république roi napoléon traité armistice siècle nazisme fascisme colonisation résistance vichy occupation démocratie monarchie bataille génocide shoah front tranchées',
  'Géographie': 'territoire région métropole mondialisation population urbain rural littoral frontière aménagement développement densité migration climat agriculture continent océan fleuve capitale',
  'SVT': 'cellule adn gène chromosome écosystème photosynthèse respiration organisme espèce évolution génétique immunité anticorps volcan séisme sédimentaire biodiversité reproduction hérédité mitose',
  'Physique-Chimie': 'atome molécule ion électron courant tension intensité résistance énergie force vitesse masse réaction acide base ph circuit lumière onde puissance électrique ohm joule',
  'Technologie': 'algorithme programme capteur actionneur objet technique cahier charges prototype robot automatisme scratch microcontrôleur chaîne énergie information',
  'Anglais': 'verb present past simple grammar vocabulary sentence english tense irregular preposition adjective noun',
  'EMC': 'citoyen laïcité droit devoir liberté égalité fraternité justice démocratie constitution engagement discrimination république valeurs',
};
const SUBJ_INDEX = Object.entries(SUBJECTS).map(([k, v]) => [k, new Set(v.split(' '))]);

const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const normalize = norm;
const tokens = s => (s.toLowerCase().match(/[\p{L}]+(?:[-'’][\p{L}]+)*/gu) || []);
const clean = s => s.replace(/\s+/g, ' ').trim();
const stripBullet = s => s.replace(/^\s*(?:[-–—•*·▪●◦]|\d+[.)]|[a-z][.)])\s+/i, '').trim();
const isBullet = s => /^\s*(?:[-–—•*·▪●◦]|\d+[.)]\s|[a-z]\)\s)/i.test(s);
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

function isHeading(line, next, prevBlank) {
  const t = line.trim();
  if (t.length < 2 || t.length > 80) return false;
  if (/^#{1,4}\s+\S/.test(t)) return true;
  if (isBullet(t) && !/^(?:[IVX]+|\d+)[.)\-]\s+\p{Lu}/u.test(t)) return false;
  if (/[.;,!?]$/.test(t)) return false;
  if (/^(?:[IVX]+|\d+(?:\.\d+)*|[A-D])[.)\-]\s+\S/.test(t) && t.split(' ').length <= 12) return true;
  if (/^[A-ZÉÈÀÂÊÎÔÛÇ0-9][A-ZÉÈÀÂÊÎÔÛÇ0-9 '’\-:]{3,}$/.test(t) && !/\d{4}/.test(t)) return true;
  if (/:$/.test(t) && t.split(' ').length <= 8) return true;
  if (prevBlank && t.split(/\s+/).length <= 8 && next && next.trim().length > t.length && !/\s=\s/.test(t)) return true;
  return false;
}

export function parseStructure(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const sections = []; let cur = { heading: null, lines: [] };
  let prevBlank = true;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l.trim()) { prevBlank = true; cur.lines.push(''); continue; }
    let nextLine = ''; for (let j = i + 1; j < lines.length; j++) if (lines[j].trim()) { nextLine = lines[j]; break; }
    if (isHeading(l, nextLine, prevBlank) && !(cur.heading === null && !cur.lines.some(x => x.trim()) && false)) {
      if (cur.heading !== null || cur.lines.some(x => x.trim())) sections.push(cur);
      cur = { heading: stripBullet(l.replace(/^#{1,4}\s+/, '')).replace(/:$/, '').replace(/^(?:[IVX]+|\d+(?:\.\d+)*)[.)\-]\s+/, ''), lines: [] };
    } else cur.lines.push(l);
    prevBlank = false;
  }
  if (cur.heading !== null || cur.lines.some(x => x.trim())) sections.push(cur);
  return sections.map(s => ({ heading: s.heading, sentences: splitSentences(s.lines) })).filter(s => s.heading || s.sentences.length);
}

export function splitSentences(lines) {
  const out = []; let para = [];
  const flush = () => { if (para.length) { const p = clean(para.join(' ')); p.split(/(?<=[.!?…])\s+(?=[A-ZÉÈÀÂÊÎÔÛÇ«"“(\d])/).forEach(s => { s = clean(s); if (s.length > 3) out.push(s); }); para = []; } };
  // Un retour à la ligne est une vraie coupure de phrase quand la ligne précédente est « autonome »
  // (formule, « Terme : définition », ligne courte sans suite) et que la suivante commence par une majuscule.
  // Les lignes d'un PDF coupées en plein milieu de phrase restent recollées.
  const standalone = (prev, next) => /^[A-ZÉÈÀÂÊÎÔÛÇ0-9«"“(]/.test(next) &&
    (/\s=\s/.test(prev) || (/\p{L}\s*:\s/u.test(prev) && prev.split(/\s+/).length <= 14) || (prev.length <= 70 && !/[,;(\-–]$/.test(prev) && !/\s(?:et|ou|de|du|des|la|le|les|un|une|à|au|aux|en|par|pour|sur|dans|que|qui|d'|l')$/i.test(prev)));
  for (const l of lines) {
    if (!l.trim()) { flush(); continue; }
    if (isBullet(l)) { flush(); const s = clean(stripBullet(l)); if (s.length > 3) out.push(s); continue; }
    if (para.length && standalone(para[para.length - 1], l.trim())) flush();
    para.push(l.trim());
  }
  flush(); return out;
}

const ARTICLE = /^(?:(?:le|la|les|un|une|des|du|de la)\s+|(?:l|d)['’])/i;
const DEF_VERB = '(?:est|sont|désigne|désignent|correspond à|correspondent à|signifie|signifient|se définit comme|se caractérise par|consiste en|consiste à|représente|représentent|permet de|appelle)';
const DEF_RE = new RegExp(`^((?:Le|La|Les|L['’]|Un|Une|Des|Du|De la)\\s*[^,.;:()]{2,70}?)\\s+(${DEF_VERB})\\s+(.{8,})$`, 'u');
const BAD_TERM = /^(?:il|elle|ils|elles|ce|cela|ceci|on|cet|cette)\b/i;

export function extractDefinitions(sentences) {
  const defs = [], seen = new Set();
  for (const raw of sentences) {
    const s = raw.replace(/\s+/g, ' ');
    let term, body, m;
    if ((m = s.match(/^([^:]{2,60}?)\s*:\s*(.{10,})$/u)) && m[1].split(/\s+/).length <= 6 && !/^\d/.test(m[1]) && !/\s=\s/.test(s) && !/[.!?]$/.test(m[1])) { term = m[1]; body = m[2]; }
    else if ((m = s.match(DEF_RE)) && !/\d/.test(m[1]) && !BAD_TERM.test(m[1]) && m[1].split(/\s+/).length <= 7) { term = m[1].replace(ARTICLE, ''); body = m[2] + ' ' + m[3]; }
    else if ((m = s.match(/^On appelle\s+(.{2,60}?)\s+((?:le|la|l['’]|les|un|une)\s.+)$/iu))) { term = m[1]; body = 'désigne ' + m[2]; }
    if (!term) continue;
    term = clean(term).replace(/^[«"“]|[»"”]$/g, ''); if (term.length < 2) continue;
    const key = norm(term); if (seen.has(key)) continue; seen.add(key);
    defs.push({ term: cap(term), def: s, body: clean(body) });
  }
  return defs;
}

export function extractDates(sentences) {
  const events = [], seen = new Set();
  const full = new RegExp(`(\\d{1,2}(?:er)?\\s+(?:${MONTH_RE})\\s+${YEAR})`, 'i');
  const range = new RegExp(`\\b(${YEAR})\\s*(?:-|–|—|à|et|jusqu'en)\\s*(${YEAR})\\b`);
  const year = new RegExp(`\\b(${YEAR})\\b`);
  for (const s of sentences) {
    let date, key, rest = s, m;
    if ((m = s.match(full))) { date = m[1]; key = +date.match(/\d{4}/)[0]; }
    else if ((m = s.match(range)) && +m[2] > +m[1] && +m[2] - +m[1] < 120) { date = `${m[1]}–${m[2]}`; key = +m[1]; }
    else if ((m = s.match(year))) { date = m[1]; key = +m[1]; }
    else continue;
    // libellé : la phrase sans l'introduction de date
    let label = s.replace(new RegExp(`^(?:En|Le|Dès|Depuis|Entre|De|Vers)?\\s*${m[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[,:–-]?\\s*`, 'i'), '').replace(/^\W+/, '');
    label = label.replace(new RegExp(`\\s*\\(${m[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`), '');
    if (label.length < 6) label = s;
    label = cap(clean(label)).replace(/[.]$/, '');
    const k = date + norm(label); if (seen.has(k)) continue; seen.add(k);
    events.push({ date, key, label, sentence: s });
  }
  return events.sort((a, b) => a.key - b.key);
}

export function extractFormulas(text) {
  const out = [], seen = new Set(); const lines = text.replace(/\r/g, '').split('\n');
  lines.forEach((raw, i) => {
    const l = clean(stripBullet(raw)); if (l.length > 70 || l.length < 3) return;
    const m = l.match(/^(?:(.{2,40}?)\s*:\s*)?(\(?[\p{L}Δ∆ρλμσπ][\w₀-₉'’]*\)?(?:\([^)]*\))?\s*=\s*[^=]{1,45})$/u);
    if (!m) return;
    const expr = m[2]; if (!/[A-Za-zΔ∆ρλμσπ]/.test(expr) || expr.split(/\s+/).length > 9) return;
    let name = m[1] || null;
    if (!name) for (let j = i - 1; j >= Math.max(0, i - 2); j--) { const p = clean(lines[j]); if (p && p.length < 50 && !/=/.test(p)) { name = p.replace(/[:.]$/, ''); break; } }
    if (seen.has(norm(expr))) return; seen.add(norm(expr));
    out.push({ name: name ? cap(name) : null, expr });
  });
  return out;
}

export function extractExamples(sentences) { return sentences.filter(s => /\b(?:par exemple|exemple\s*:|ex\s*:|comme le|notamment)\b/i.test(s)).slice(0, 8); }

export function keywords(text, defs, sections, n = 12) {
  const freq = new Map(), surface = new Map();
  for (const w of tokens(text)) {
    if (w.length < 4 || STOP.has(w) || /^\d/.test(w)) continue;
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  const bump = (str, k) => tokens(str).forEach(w => { if (freq.has(w)) freq.set(w, freq.get(w) + k); });
  defs.forEach(d => bump(d.term, 4)); sections.forEach(s => s.heading && bump(s.heading, 3));
  // forme d'affichage = première occurrence trouvée dans le texte
  (text.match(/[\p{L}]+(?:[-'’][\p{L}]+)*/gu) || []).forEach(w => { const l = w.toLowerCase(); if (freq.has(l) && !surface.has(l)) surface.set(l, w); });
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([w]) => surface.get(w) || w).map(w => (w === w.toUpperCase() && w.length <= 4) ? w : w.toLowerCase());
}

export function guessSubject(text) {
  const toks = tokens(text).map(w => w); const set = new Map();
  for (const w of toks) set.set(w, (set.get(w) || 0) + 1);
  let best = 'Autre', score = 1;
  for (const [subj, words] of SUBJ_INDEX) {
    let sc = 0; for (const w of words) if (set.has(w)) sc += Math.min(set.get(w), 3);
    if (sc > score) { score = sc; best = subj; }
  }
  return best;
}

export function suggestTitle(text, sections, kws) {
  const first = text.split('\n').map(clean).find(Boolean) || '';
  if (sections[0]?.heading && !sections[0].sentences.length || (sections[0]?.heading && first.replace(/^#+\s*/, '').startsWith(sections[0].heading.slice(0, 10)))) return sections[0].heading;
  if (first && first.length <= 70 && !/[.!?]$/.test(first)) return first.replace(/^#+\s*/, '');
  return kws.slice(0, 3).map(cap).join(' · ') || 'Cours sans titre';
}

// importance des phrases (pour fiches courtes et visuels)
export function rankSentences(sentences, kws, defs, events) {
  const kset = new Set(kws.map(norm)); const dterms = new Set(defs.map(d => d.def)); const evs = new Set(events.map(e => e.sentence));
  return sentences.map((s, i) => {
    let sc = 0; for (const w of tokens(s)) if (kset.has(norm(w))) sc += 1;
    if (dterms.has(s)) sc += 4; if (evs.has(s)) sc += 3; if (s.length > 220) sc -= 2; if (s.length < 25) sc -= 2;
    return { s, i, sc };
  }).sort((a, b) => b.sc - a.sc);
}

export function analyze(text) {
  text = (text || '').trim();
  const sections = parseStructure(text);
  const sentences = sections.flatMap(s => s.sentences);
  const definitions = extractDefinitions(sentences);
  const events = extractDates(sentences);
  const formulas = extractFormulas(text);
  const examples = extractExamples(sentences);
  const kws = keywords(text, definitions, sections);
  return {
    title: suggestTitle(text, sections, kws), subject: guessSubject(text), keywords: kws,
    sections, sentences, definitions, events, formulas, examples,
    stats: { words: tokens(text).length, sentences: sentences.length },
  };
}

// raccourcit une phrase à une longueur donnée sans trahir le sens : coupe à la virgule / au mot et ajoute « … »
export function shorten(s, max) {
  s = clean(s); if (s.length <= max) return s;
  const cut = s.slice(0, max); const c = Math.max(cut.lastIndexOf(','), cut.lastIndexOf(';'), cut.lastIndexOf(' – '));
  const base = c > max * 0.55 ? cut.slice(0, c) : cut.slice(0, cut.lastIndexOf(' '));
  return base.replace(/[\s,;:]+$/, '') + ' …';
}
export function wrap(s, width) {
  const words = clean(s).split(' '); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > width && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) lines.push(cur); return lines;
}
