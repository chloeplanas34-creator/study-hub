import { h, icon, toast, esc } from '../../core/ui.js';
import { db, getSettings, logActivity } from '../../core/db.js';
import { CONFIG } from '../../config.js';
import { LEVELS, buildQueue, review, dueCount, syncCards, isMastered, isWeak, isNew, reviewsToday } from '../../logic/flashcards.js';

export default async function (area, course) {
  const st = await getSettings();
  let level = 0, onlyWeak = false;
  const stage = h('div'); area.append(stage);
  await syncCards(course);

  async function home() {
    const all = (await db.all('cards')).filter(c => c.courseId === course.id), c = await dueCount(course.id), today = await reviewsToday();
    stage.replaceChildren(h('div', { class: 'grid g2' },
      h('div', { class: 'card stack' }, h('h3', {}, 'Séance de révision'),
        all.length ? h('div', { class: 'grid g4' }, [[c.due, 'à réviser'], [c.fresh, 'nouvelles'], [all.filter(isMastered).length, 'maîtrisées'], [all.filter(isWeak).length, 'fragiles']].map(([n, l]) => h('div', { class: 'stat' }, h('b', {}, n), h('span', {}, l)))) : null,
        all.length ? null : h('div', { class: 'notice warn' }, 'Aucune carte n\'a pu être générée : le cours ne contient pas de définitions, dates ou phrases clés reconnaissables. Ajoute des définitions sous la forme « Terme : explication » ou « Le X est … ».'),
        h('div', {}, h('b', {}, 'Difficulté'), h('div', { class: 'pill-row', style: { marginTop: '6px' } }, [[0, 'Toutes'], ...Object.entries(LEVELS)].map(([l, n]) => h('button', { class: 'pill' + (+l === level ? ' sel' : ''), onclick: e => { level = +l; [...e.target.parentNode.children].forEach(b => b.classList.toggle('sel', b === e.target)); } }, n)))),
        h('label', { class: 'row small' }, h('input', { type: 'checkbox', style: { width: 'auto' }, onchange: e => onlyWeak = e.target.checked }), 'Réviser seulement mes cartes fragiles'),
        h('button', { class: 'btn primary', disabled: !all.length, onclick: start }, h('span', { html: icon('flame') }), `Commencer (${Math.min(st.sessionSize, c.due + Math.min(c.fresh, st.newPerDay))} cartes max.)`),
        today >= CONFIG.srs.dailySoftCap ? h('div', { class: 'notice warn' }, `Tu as déjà revu ${today} cartes aujourd'hui : c'est largement suffisant. Fais une pause, la mémoire a besoin de repos pour fixer.`) : h('p', { class: 'muted small' }, `Séances courtes de ${st.sessionSize} cartes, ${st.newPerDay} nouvelles par jour au maximum : mieux vaut un peu chaque jour que beaucoup d'un coup.`)),
      h('div', { class: 'card stack' }, h('h3', {}, `Toutes les cartes (${all.length})`), h('div', { style: { maxHeight: '420px', overflow: 'auto' } }, all.sort((a, b) => a.level - b.level).map(cd => h('div', { class: 'list-item' }, h('span', { class: 'chip' }, LEVELS[cd.level]), h('div', { class: 'grow' }, h('div', {}, cd.q), h('div', { class: 'muted small' }, isNew(cd) ? 'Nouvelle' : isMastered(cd) ? 'Maîtrisée' : isWeak(cd) ? 'Fragile' : `Prochaine révision : ${new Date(cd.due).toLocaleDateString('fr-FR')}`)),
        h('button', { class: 'btn sm ghost', 'aria-label': 'Supprimer la carte', onclick: async () => { await db.del('cards', cd.id); toast('Carte supprimée'); home(); } }, h('span', { html: icon('trash') }))))))));
  }

  async function start() {
    const queue = await buildQueue({ courseId: course.id, level, size: st.sessionSize, newPerDay: st.newPerDay, onlyWeak });
    if (!queue.length) return stage.replaceChildren(h('div', { class: 'card center stack' }, h('h3', {}, '🎉 Rien à réviser pour le moment'), h('p', { class: 'muted' }, "Toutes les cartes sont à jour (ou la limite de nouvelles cartes du jour est atteinte). Reviens plus tard !"), h('button', { class: 'btn', onclick: home }, 'Retour')));
    let i = 0; const results = [];
    const show = () => {
      if (i >= queue.length) return finish();
      const c = queue[i]; let flipped = false;
      const card = h('div', { class: 'fc', tabindex: 0, role: 'button', 'aria-label': 'Retourner la carte', onclick: flip, onkeydown: e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } } },
        h('div', { class: 'face front' }, h('span', { class: 'tagline' }, `Question · ${LEVELS[c.level]}`), c.q), h('div', { class: 'face back' }, h('span', { class: 'tagline' }, 'Réponse'), c.a));
      const grades = h('div', { class: 'grade', hidden: true }, [[0, 'Je ne savais pas', 'revoir bientôt', ''], [1, 'Hésitant', 'revoir assez vite', ''], [2, 'Je savais', '', 'primary'], [3, 'Facile', 'espacer plus', '']].map(([g, l, s, cl], k) => h('button', { class: 'btn ' + cl, onclick: () => answer(g) }, h('span', {}, `${k + 1} · ${l}`), h('small', {}, s))));
      const hint = h('div', { class: 'center muted small', style: { marginTop: '12px' } }, 'Réfléchis, puis retourne la carte (clic, Espace ou Entrée). Raccourcis : 1 à 4 pour noter.');
      function flip() { flipped = !flipped; card.classList.toggle('flip', flipped); grades.hidden = !flipped; hint.hidden = flipped; }
      async function answer(g) { if (!flipped) return; document.removeEventListener('keydown', onKey); const upd = review(c, g); await db.put('cards', upd); results.push(g); i++; show(); }
      const onKey = e => { if (/input|textarea/i.test(e.target.tagName)) return; if (e.key === ' ') { e.preventDefault(); flip(); } else if (flipped && '1234'.includes(e.key)) answer(+e.key - 1); };
      document.addEventListener('keydown', onKey); cleanupKey = () => document.removeEventListener('keydown', onKey);
      stage.replaceChildren(h('div', { class: 'row spread', style: { maxWidth: '640px', margin: '0 auto 12px' } }, h('button', { class: 'btn sm ghost', onclick: () => { cleanupKey(); finish(true); } }, 'Arrêter'), h('span', { class: 'muted' }, `${i + 1} / ${queue.length}`)),
        h('div', { class: 'progress', style: { maxWidth: '640px', margin: '0 auto 18px' } }, h('i', { style: { width: (i / queue.length * 100) + '%' } })), h('div', { class: 'fc-wrap' }, card), grades, hint);
      card.focus();
    };
    async function finish(early) {
      if (results.length) await logActivity('cards', `Révision : ${results.length} flashcards (${course.title})`, `#/course/${course.id}/cards`);
      const ok = results.filter(g => g >= 2).length;
      stage.replaceChildren(h('div', { class: 'card center stack', style: { maxWidth: '560px', margin: '0 auto' } }, h('h2', {}, early ? 'Séance arrêtée' : 'Séance terminée 👏'),
        results.length ? h('p', {}, `${results.length} carte(s) revue(s) · ${ok} bien retenue(s) · ${results.length - ok} à revoir.`) : null,
        h('div', { class: 'notice' }, h('span', { html: icon('clock') }), "Pause conseillée : lève-toi, bois un verre d'eau. Les cartes que tu as ratées reviendront bientôt, les autres plus tard."),
        h('button', { class: 'btn primary', onclick: home }, 'Terminer')));
    }
    show();
  }
  let cleanupKey = () => { };
  await home();
  return () => cleanupKey();
}
