const log = []; const ok = (c, m) => log.push((c ? 'OK   ' : 'FAIL ') + m);
const H = await import('/js/logic/histo.js'); const D = await import('/js/data/histo-data.js'); const C = await import('/js/data/countries.js');
const world = await H.loadWorld();
ok(world.length >= 170, 'fond de carte décodé : ' + world.length + ' pays');
const unknown = world.filter(w => !w.info).map(w => w.key); ok(!unknown.length, 'tous les pays du fond de carte ont une fiche (inconnus : ' + unknown.join(',') + ')');
const keys = new Set(world.map(w => w.key)); const orphan = Object.keys(C.COUNTRIES).filter(k => !keys.has(k) && k !== '010'); ok(!orphan.length, 'aucune fiche sans pays sur la carte (' + orphan.join(',') + ')');
// capitale située dans l'emprise du pays (détecte les fautes de frappe de coordonnées)
const bad = []; for (const w of world) { const c = w.info; if (!c || !c.capital) continue; const [x, y] = H.project(c.lon, c.lat); const pad = 12; const inside = w.boxes.some(b => [x, x - H.W, x + H.W].some(xx => xx >= b[0] - pad && xx <= b[2] + pad) && y >= b[1] - pad && y <= b[3] + pad); if (!inside) bad.push(c.name + '/' + c.capital); }
ok(!bad.length, 'capitales dans leur pays : ' + (bad.length ? 'HORS EMPRISE ' + bad.join(', ') : 'toutes cohérentes'));
// données
const ids = D.EVENTS.map(e => e.id); ok(new Set(ids).size === ids.length, 'identifiants d\'événements uniques (' + ids.length + ')');
ok(D.EVENTS.every(e => e.figs.every(f => D.fig(f))), 'personnages liés existants');
ok(D.EVENTS.every(e => D.THEMES[e.th] && e.lat >= -90 && e.lat <= 90 && e.lon >= -180 && e.lon <= 180 && e.text.length > 40), 'événements : thème, coordonnées, texte valides');
ok(new Set(D.FIGURES.map(f => f.id)).size === D.FIGURES.length && D.FIGURES.every(f => f.facts.length >= 3 && f.b < f.d), 'personnages : ' + D.FIGURES.length + ' fiches valides');
ok(D.EVENTS.every(e => e.t >= 1914 && e.t < 2003), 'événements entre 1914 et 2002');
// défis : toutes les combinaisons, répétées
let nq = 0, problems = [];
for (const kind of Object.keys(H.KINDS)) for (const level of Object.keys(H.LEVELS)) for (let rep = 0; rep < 15; rep++) {
  const qs = H.buildChallenge(kind, level, { world, n: kind === 'order' ? 5 : 10 }); nq += qs.length;
  if (!qs.length) problems.push(`${kind}/${level} vide`);
  for (const q of qs) {
    const tag = `${kind}/${level}`;
    if (q.type === 'mcq') { if (q.options.length !== 4 || new Set(q.options).size !== 4 || !q.options.includes(q.answer)) problems.push(tag + ' mcq invalide : ' + q.prompt); }
    else if (q.type === 'text') { if (!q.answer) problems.push(tag + ' sans réponse'); }
    else if (q.type === 'order') { const ts = q.answer.map(id => D.ev(id).t); if (q.items.length !== q.answer.length || [...q.items].sort().join() !== [...q.answer].sort().join() || ts.some((t, i) => i && t <= ts[i - 1])) problems.push(tag + ' ordre invalide'); }
    else if (q.type === 'map') { if (!C.COUNTRIES[q.answer]?.quiz || !keys.has(q.answer)) problems.push(tag + ' pays invalide ' + q.answer); }
    if (!q.explain) problems.push(tag + ' sans explication');
  }
}
ok(!problems.length, `${nq} questions générées, valides ${problems.length ? ': ' + problems.slice(0, 5).join(' | ') : ''}`);
// vérification de la correction
const q1 = { type: 'mcq', answer: 'a' }; ok(H.checkAnswer(q1, 'a') && !H.checkAnswer(q1, 'b'), 'correction QCM');
const q2 = { type: 'text', answer: 'Washington D.C.' }; ok(H.checkAnswer(q2, 'washington dc') && !H.checkAnswer(q2, 'Londres'), 'correction texte (accents/ponctuation)');
const q3 = { type: 'text', answer: 'Ouagadougou' }; ok(H.checkAnswer(q3, 'Ouagadougo') && !H.checkAnswer({ type: 'text', answer: 'Rome' }, 'Rama'), 'tolérance faute de frappe (mots longs seulement)');
ok(H.checkAnswer({ type: 'text', numeric: true, answer: '1944' }, '1944') && !H.checkAnswer({ type: 'text', numeric: true, answer: '1944' }, '1945'), 'correction année exacte');
ok(H.checkAnswer({ type: 'order', answer: ['a', 'b'] }, ['a', 'b']) && !H.checkAnswer({ type: 'order', answer: ['a', 'b'] }, ['b', 'a']), 'correction ordre');
return log.join('\n') + '\nFAILS=' + log.filter(l => l.startsWith('FAIL')).length;
