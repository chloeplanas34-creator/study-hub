import { h, icon, toast, shuffle } from '../../core/ui.js';
import { db, logActivity } from '../../core/db.js';
import { QTYPES, pickQuiz, checkShort, saveResult } from '../../logic/quiz.js';

export default async function (area, course) {
  const stage = h('div'); area.append(stage);
  const sel = new Set(['qcm', 'vf', 'short', 'assoc', 'order', 'open']); let count = 10, mode = 'instant';
  const pool = { definitions: (await db.all('courses')).filter(c => c.id !== course.id).flatMap(c => c.knowledge.definitions) };

  async function home() {
    const past = (await db.all('quizResults')).filter(r => r.courseId === course.id).sort((a, b) => b.ts - a.ts).slice(0, 5);
    const cnt = h('span', { class: 'chip p' }, `${count} questions`);
    stage.replaceChildren(h('div', { class: 'grid g2', style: { alignItems: 'start' } },
      h('div', { class: 'card stack' }, h('h3', {}, 'Créer un quiz'),
        h('div', {}, h('b', {}, 'Formats'), h('div', { class: 'pill-row', style: { marginTop: '6px' } }, Object.entries(QTYPES).map(([k, l]) => h('button', { class: 'pill' + (sel.has(k) ? ' sel' : ''), 'aria-pressed': sel.has(k), onclick: e => { sel.has(k) ? sel.delete(k) : sel.add(k); e.target.classList.toggle('sel'); e.target.setAttribute('aria-pressed', sel.has(k)); } }, l)))),
        h('label', { class: 'f' }, h('span', {}, 'Nombre de questions : ', cnt), h('input', { type: 'range', min: 3, max: 20, value: count, oninput: e => { count = +e.target.value; cnt.textContent = count + ' questions'; } })),
        h('div', {}, h('b', {}, 'Correction'), h('div', { class: 'pill-row', style: { marginTop: '6px' } }, [['instant', 'Après chaque réponse'], ['end', 'À la fin']].map(([m, l]) => h('button', { class: 'pill' + (m === mode ? ' sel' : ''), onclick: e => { mode = m; [...e.target.parentNode.children].forEach(b => b.classList.toggle('sel', b === e.target)); } }, l)))),
        h('button', { class: 'btn primary', onclick: start }, h('span', { html: icon('quiz') }), 'Lancer le quiz'),
        h('p', { class: 'muted small' }, 'Les questions sont tirées de ton cours ; celles que tu as le moins vues passent en premier, pour éviter de toujours revoir les mêmes.')),
      h('div', { class: 'card stack' }, h('h3', {}, 'Derniers résultats'), past.length ? past.map(r => h('div', { class: 'list-item' }, h('span', { class: 'chip ' + (r.score / r.total >= .7 ? 'ok' : 'warn') }, `${r.score}/${r.total}`), h('div', { class: 'grow' }, new Date(r.ts).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })))) : h('p', { class: 'muted' }, "Aucun quiz passé sur ce cours pour l'instant."))));
  }

  async function start() {
    if (!sel.size) return toast('Choisis au moins un format.', 'err');
    const { questions, available } = await pickQuiz(course, [...sel], count, pool);
    if (!questions.length) return toast("Ce cours ne permet pas de créer de question dans ces formats. Essaie d'autres formats ou enrichis le cours (définitions, dates).", 'err');
    if (questions.length < count) toast(`Seulement ${questions.length} question(s) possible(s) avec ce cours et ces formats.`);
    const details = []; let i = 0;
    const next = () => { i++; i < questions.length ? ask() : finish(); };
    function ask() {
      const q = questions[i]; let done = false; const fb = h('div'); const body = h('div', { class: 'stack' });
      const record = (ok, extra) => { if (done) return; done = true; details.push({ concept: q.concept, ok, type: q.type, q }); if (mode === 'instant') { fb.replaceChildren(h('div', { class: 'notice ' + (ok === true ? '' : ok === 'partial' ? 'warn' : 'bad') }, h('span', { html: icon(ok === true ? 'check' : 'info') }), h('div', {}, h('b', {}, ok === true ? 'Bien joué ! ' : ok === 'partial' ? 'Presque. ' : 'Pas tout à fait. '), extra || '', q.explain ? h('div', { class: 'small muted', style: { whiteSpace: 'pre-wrap', marginTop: '4px' } }, 'Dans ton cours : ' + q.explain) : null)), h('button', { class: 'btn primary', style: { marginTop: '12px' }, onclick: next, autofocus: true }, i + 1 < questions.length ? 'Question suivante' : 'Voir le résultat')); fb.querySelector('button').focus(); } else setTimeout(next, 250); };
      const nextBtn = (fn, label = 'Valider') => h('button', { class: 'btn primary', onclick: fn }, label);
      if (q.type === 'qcm' || q.type === 'vf') {
        const opts = q.options.map((o, k) => h('button', { class: 'opt', onclick: () => { if (done) return; const ok = k === q.answer; opts.forEach((b, j) => { if (mode === 'instant') { b.classList.toggle('good', j === q.answer); if (j === k && !ok) b.classList.add('wrong'); } else b.classList.toggle('sel', j === k); b.disabled = true; }); record(ok); } }, o));
        body.append(...opts);
      } else if (q.type === 'short') {
        const inp = h('input', { placeholder: 'Ta réponse…', autofocus: true, 'aria-label': 'Ta réponse', onkeydown: e => { if (e.key === 'Enter') go(); } });
        const go = () => { if (done) return; inp.disabled = true; const ok = checkShort(q, inp.value); record(ok, ok ? '' : `Réponse attendue : ${q.answer}. `); };
        body.append(inp, nextBtn(go));
      } else if (q.type === 'open') {
        const ta = h('textarea', { placeholder: 'Écris ta réponse avec tes mots…', rows: 4, 'aria-label': 'Ta réponse' }), model = h('div', { class: 'box notice', hidden: true }, h('div', {}, h('b', {}, 'Réponse du cours : '), q.model));
        const reveal = h('button', { class: 'btn primary', onclick: () => { model.hidden = false; reveal.hidden = true; self.append(h('div', { class: 'small muted' }, "Compare avec le cours, puis auto-évalue-toi honnêtement :"), h('div', { class: 'row' }, [[true, 'Je savais'], ['partial', 'En partie'], [false, 'À revoir']].map(([v, l]) => h('button', { class: 'btn', onclick: () => { self.querySelectorAll('button').forEach(b => b.disabled = true); record(v); } }, l)))); } }, 'Voir la réponse du cours');
        const self = h('div', { class: 'stack' }, model); body.append(ta, reveal, self);
        q.explain = '';
      } else if (q.type === 'assoc') {
        const rights = shuffle(q.pairs.map(p => p.right)); const selects = q.pairs.map(p => h('select', { 'aria-label': p.left }, h('option', { value: '' }, '— choisir —'), rights.map(r => h('option', { value: r }, r))));
        const go = () => { if (done) return; if (selects.some(s => !s.value)) return toast('Associe chaque terme.', 'err'); const good = selects.filter((s, k) => s.value === q.pairs[k].right).length; selects.forEach((s, k) => { s.disabled = true; if (mode === 'instant') s.style.borderColor = s.value === q.pairs[k].right ? 'var(--ok)' : 'var(--bad)'; }); record(good === q.pairs.length ? true : good > 0 ? 'partial' : false, `${good}/${q.pairs.length} bonnes associations.`); };
        body.append(...q.pairs.map((p, k) => h('label', { class: 'f' }, h('span', {}, p.left), selects[k])), nextBtn(go));
      } else if (q.type === 'order') {
        let cur = shuffle(q.items.map((t, k) => ({ t, k }))); if (cur.every((x, k) => x.k === k)) cur.reverse();
        const list = h('div'); const draw = () => list.replaceChildren(...cur.map((x, p) => h('div', { class: 'order-item' }, h('span', {}, `${p + 1}. ${x.t}`), h('button', { class: 'btn sm', 'aria-label': 'Monter', disabled: p === 0 || done, onclick: () => { [cur[p - 1], cur[p]] = [cur[p], cur[p - 1]]; draw(); } }, h('span', { html: icon('up') })), h('button', { class: 'btn sm', 'aria-label': 'Descendre', disabled: p === cur.length - 1 || done, onclick: () => { [cur[p + 1], cur[p]] = [cur[p], cur[p + 1]]; draw(); } }, h('span', { html: icon('down') })))));
        draw(); body.append(list, nextBtn(() => { if (done) return; const ok = cur.every((x, k) => x.k === k); record(ok, ok ? '' : 'Ordre correct : ' + q.items.join(' → ')); draw(); }));
      }
      stage.replaceChildren(h('div', { class: 'card stack', style: { maxWidth: '720px', margin: '0 auto' } },
        h('div', { class: 'row spread' }, h('span', { class: 'chip p' }, QTYPES[q.type]), h('span', { class: 'muted' }, `${i + 1} / ${questions.length}`)), h('div', { class: 'progress' }, h('i', { style: { width: (i / questions.length * 100) + '%' } })),
        h('h2', { style: { fontSize: '1.2rem' } }, q.prompt), body, fb));
      stage.querySelector('input,textarea')?.focus();
    }
    async function finish() {
      const res = await saveResult(course, mode, details); await logActivity('quiz', `Quiz ${res.score}/${res.total} (${course.title})`, `#/course/${course.id}/quiz`);
      const pct = Math.round(res.score / res.total * 100), wrong = details.filter(d => d.ok !== true);
      stage.replaceChildren(h('div', { class: 'stack', style: { maxWidth: '720px', margin: '0 auto' } },
        h('div', { class: 'card center stack' }, h('h2', {}, `${res.score} / ${res.total}`), h('div', { class: 'progress' }, h('i', { style: { width: pct + '%' } })), h('p', { class: 'muted' }, pct >= 80 ? 'Excellent, ces notions sont bien en place.' : pct >= 50 ? 'Bonne base : relis les points ci-dessous.' : 'Pas de panique : relis la fiche puis refais un quiz demain.')),
        wrong.length ? h('div', { class: 'card stack' }, h('h3', {}, 'À revoir'), wrong.map(d => h('div', { class: 'box' }, h('b', {}, d.q.prompt), h('div', { class: 'muted small', style: { whiteSpace: 'pre-wrap' } }, d.q.explain || d.q.model || '')))) : null,
        mode === 'end' ? h('div', { class: 'card stack' }, h('h3', {}, 'Correction détaillée'), details.map(d => h('div', { class: 'row small', style: { alignItems: 'flex-start' } }, h('span', { class: 'chip ' + (d.ok === true ? 'ok' : d.ok === 'partial' ? 'warn' : 'bad') }, d.ok === true ? '✓' : d.ok === 'partial' ? '≈' : '✗'), h('div', {}, h('div', {}, d.q.prompt), d.q.explain ? h('div', { class: 'muted', style: { whiteSpace: 'pre-wrap' } }, d.q.explain) : null)))) : null,
        h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: start }, 'Nouveau quiz'), h('button', { class: 'btn', onclick: home }, 'Retour'))));
    }
    ask();
  }
  await home();
}
