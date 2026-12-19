import { h, icon, ago } from '../core/ui.js';
import { db, getSettings } from '../core/db.js';
import { listCourses } from '../core/courses.js';
import { dueCount, isMastered, reviewsToday } from '../logic/flashcards.js';

const ICON = { import: 'upload', edit: 'edit', cards: 'cards', quiz: 'quiz', fiche: 'file', visual: 'image', session: 'bot', orient: 'compass', histo: 'map' };

export default async function (root) {
  const st = await getSettings(), courses = await listCourses(), act = (await db.all('activity')).sort((a, b) => b.ts - a.ts).slice(0, 6);
  const cards = await db.all('cards'), due = await dueCount(), today = await reviewsToday(), results = await db.all('quizResults'), visuals = await db.all('visuals');
  const hr = new Date().getHours(), hello = hr < 6 || hr >= 18 ? 'Bonsoir' : 'Bonjour';
  const byCourse = []; for (const c of courses) { const d = await dueCount(c.id); if (d.due) byCourse.push([c, d.due]); }
  const recent = [...courses].filter(c => c.opened).sort((a, b) => b.opened - a.opened).slice(0, 3);
  const mastered = cards.filter(isMastered).length, pct = cards.length ? Math.round(mastered / cards.length * 100) : 0;

  const { getFavJobs } = await import('./orient.js'), { JOBS, CATS } = await import('../data/orient-data.js');
  const favJobs = (await getFavJobs()).map(id => JOBS.find(j => j.id === id)).map(j => ({ ...j, cat: CATS.find(c => c.id === j.c).n }));
  const discoveries = (await db.all('activity')).filter(a => a.type === 'histo').sort((a, b) => b.ts - a.ts).slice(0, 5);
  root.dataset.title = 'Accueil';
  root.append(
    h('div', { class: 'hero' }, h('h1', {}, `${hello}${st.name ? ' ' + st.name : ''} 👋`), h('p', {}, courses.length ? (due.due ? `Tu as ${due.due} carte(s) à réviser aujourd'hui. Une petite séance de 10 minutes suffit !` : "Tout est à jour. Tu peux importer un nouveau cours ou découvrir un autre module.") : "Bienvenue sur STUDY HUB ! Commence par importer ton premier cours : l'application en tire des fiches, des flashcards, des quiz et des schémas."),
      h('div', { class: 'row', style: { marginTop: '16px' } }, h('a', { class: 'btn', href: '#/import', style: { color: '#1c1a3a', background: '#fff' } }, h('span', { html: icon('plus') }), 'Importer un cours'), courses.length ? h('a', { class: 'btn', href: '#/library', style: { color: '#1c1a3a', background: '#fff' } }, 'Ma bibliothèque') : null)),
    h('div', { class: 'grid g3', style: { margin: '20px 0' } },
      [['a', 'brain', 'MEMORIZ', 'Apprendre et mémoriser tes cours : fiches, flashcards, quiz, schémas.', '#/memoriz', null], ['b', 'compass', 'ORIENT+', 'Découvrir les métiers et préparer ton orientation après la 3ᵉ.', '#/orient', null], ['c', 'map', 'HISTOMAP', 'Histoire et géographie en cartes et frises interactives.', '#/histomap', null]]
        .map(([c, i, t, d, href, tag]) => h('a', { class: 'card mod', href }, h('span', { class: 'big ' + c, html: icon(i) }), h('div', { class: 'row spread' }, h('h3', { style: { margin: 0 } }, t), tag ? h('span', { class: 'chip' }, tag) : h('span', { class: 'chip ok' }, 'Disponible')), h('span', { class: 'muted' }, d)))),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card stack' }, h('h3', {}, 'Révisions à effectuer'), byCourse.length ? byCourse.map(([c, n]) => h('a', { class: 'list-item', href: `#/course/${c.id}/cards` }, h('span', { html: icon('cards') }), h('div', { class: 'grow' }, h('b', {}, c.title)), h('span', { class: 'chip warn' }, `${n} carte(s)`))) : h('p', { class: 'muted' }, cards.length ? 'Aucune révision en attente. 🎉' : "Les révisions apparaîtront ici dès que tu auras importé un cours.")),
      h('div', { class: 'card stack' }, h('h3', {}, 'Ma progression'), h('div', { class: 'grid g4' }, [[courses.length, 'cours'], [cards.reduce((n, c) => n + (c.history?.length ? 1 : 0), 0), 'cartes déjà révisées'], [results.length, 'quiz passés'], [visuals.length, 'visuels']].map(([n, l]) => h('div', { class: 'stat' }, h('b', {}, n), h('span', {}, l)))),
        cards.length ? h('div', {}, h('div', { class: 'row spread small' }, h('span', {}, 'Cartes maîtrisées'), h('b', {}, `${mastered}/${cards.length}`)), h('div', { class: 'progress' }, h('i', { style: { width: pct + '%' } }))) : null,
        h('div', { class: 'small muted' }, `Aujourd'hui : ${today} carte(s) révisée(s).`), h('a', { href: '#/progress' }, 'Voir le détail →')),
      h('div', { class: 'card stack' }, h('h3', {}, 'Activités récentes'), act.length ? act.map(a => h('a', { class: 'list-item', href: a.link || '#/' }, h('span', { html: icon(ICON[a.type] || 'info') }), h('div', { class: 'grow' }, a.label), h('span', { class: 'muted small' }, ago(a.ts)))) : h('p', { class: 'muted' }, 'Rien pour le moment : ton historique apparaîtra ici.')),
      h('div', { class: 'card stack' }, h('h3', {}, 'Cours récemment consultés'), recent.length ? recent.map(c => h('a', { class: 'list-item', href: '#/course/' + c.id }, h('span', { html: icon('book') }), h('div', { class: 'grow' }, h('b', {}, c.title), h('div', { class: 'muted small' }, c.subject)), h('span', { class: 'muted small' }, ago(c.opened)))) : h('p', { class: 'muted' }, 'Aucun cours consulté pour le moment.'),
        h('h3', { style: { marginTop: '10px' } }, 'Raccourcis'), h('div', { class: 'row' }, h('a', { class: 'btn sm', href: '#/import' }, 'Importer'), h('a', { class: 'btn sm', href: '#/library' }, 'Bibliothèque'), h('a', { class: 'btn sm', href: '#/settings' }, 'Paramètres')))),
    h('div', { class: 'grid g2', style: { marginTop: '16px' } },
      h('div', { class: 'card stack' }, h('h3', {}, 'Mes métiers favoris'), favJobs.length ? favJobs.slice(0, 5).map(j => h('a', { class: 'list-item', href: '#/orient/job/' + j.id }, h('span', { style: { color: '#f5a524' }, html: icon('star') }), h('div', { class: 'grow' }, h('b', {}, j.n), h('div', { class: 'muted small' }, j.cat)))) : h('p', { class: 'muted' }, "Aucun métier en favori pour le moment. Explore ORIENT+ et clique sur l'étoile."), h('a', { href: '#/orient' }, 'Explorer les métiers →')),
      h('div', { class: 'card stack' }, h('h3', {}, 'Découvertes historiques récentes'), discoveries.length ? discoveries.map(a => h('a', { class: 'list-item', href: a.link }, h('span', { html: icon('map') }), h('div', { class: 'grow' }, a.label), h('span', { class: 'muted small' }, ago(a.ts)))) : h('p', { class: 'muted' }, 'Tes dernières découvertes (événements, personnages, pays) apparaîtront ici.'), h('a', { href: '#/histomap' }, 'Ouvrir HISTOMAP →'))));
}
