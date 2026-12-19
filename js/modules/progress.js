import { h, icon, esc } from '../core/ui.js';
import { db } from '../core/db.js';
import { listCourses } from '../core/courses.js';
import { isMastered, isWeak, reviewsToday } from '../logic/flashcards.js';
import { CONFIG } from '../config.js';

export default async function (root) {
  root.dataset.title = 'Ma progression';
  const courses = await listCourses(), cards = await db.all('cards'), results = (await db.all('quizResults')).sort((a, b) => b.ts - a.ts), sessions = await db.all('sessions'), concepts = await db.all('concepts'), today = await reviewsToday();
  const title = id => courses.find(c => c.id === id)?.title || 'Cours supprimé';
  // révisions sur 7 jours
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i)); return { t0: d.getTime(), label: d.toLocaleDateString('fr-FR', { weekday: 'short' }), n: 0 }; });
  cards.forEach(c => (c.history || []).forEach(x => { const d = days.find(d => x.ts >= d.t0 && x.ts < d.t0 + 86400000); if (d) d.n++; }));
  const max = Math.max(5, ...days.map(d => d.n)), reviewed = cards.filter(c => c.history?.length).length;
  const mastered = cards.filter(isMastered), weak = cards.filter(isWeak);
  const wk = concepts.filter(c => c.wrong > c.right).sort((a, b) => b.wrong - a.wrong).slice(0, 8);
  const avg = results.length ? Math.round(results.reduce((s, r) => s + r.score / r.total, 0) / results.length * 100) : null;
  const bars = `<svg viewBox="0 0 420 150" role="img" aria-label="Cartes révisées par jour sur 7 jours" style="width:100%;max-width:520px">${days.map((d, i) => { const hh = d.n / max * 100; return `<rect x="${i * 60 + 10}" y="${115 - hh}" width="38" height="${Math.max(hh, 2)}" rx="8" fill="url(#bg)"/><text x="${i * 60 + 29}" y="${108 - hh}" text-anchor="middle" font-size="12" fill="currentColor">${d.n || ''}</text><text x="${i * 60 + 29}" y="140" text-anchor="middle" font-size="12" fill="currentColor" opacity=".7">${esc(d.label)}</text>`; }).join('')}<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d4aff"/><stop offset="1" stop-color="#14b8a6"/></linearGradient></defs></svg>`;
  const empty = !courses.length;
  root.append(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Ma progression'), h('p', { class: 'muted', style: { margin: 0 } }, 'Uniquement des chiffres réels, calculés à partir de ton activité.'))),
    empty ? h('div', { class: 'empty' }, h('h3', {}, 'Rien à afficher pour le moment'), h('p', {}, 'Importe un cours et révise : tes statistiques apparaîtront ici.'), h('a', { class: 'btn primary', href: '#/import' }, 'Importer un cours')) : null,
    h('div', { class: 'grid g4' }, [[courses.length, 'cours importés'], [reviewed, `flashcards révisées (sur ${cards.length})`], [avg == null ? '–' : avg + ' %', `moyenne aux quiz (${results.length})`], [sessions.length, 'sessions avec Pixel'], [mastered.length, 'cartes maîtrisées'], [weak.length, 'cartes à revoir']].map(([n, l]) => h('div', { class: 'card stat' }, h('b', {}, n), h('span', {}, l)))),
    h('div', { class: 'grid g2', style: { marginTop: '16px' } },
      h('div', { class: 'card stack' }, h('h3', {}, 'Cartes révisées ces 7 derniers jours'), h('div', { html: bars }),
        today >= CONFIG.srs.dailySoftCap ? h('div', { class: 'notice warn' }, `${today} cartes aujourd'hui : fais une vraie pause, c'est bien assez.`) : h('p', { class: 'muted small' }, "Repère : 15 à 30 minutes par jour de révision régulière valent mieux qu'une longue séance la veille.")),
      h('div', { class: 'card stack' }, h('h3', {}, 'Notions maîtrisées'), mastered.length ? mastered.slice(0, 8).map(c => h('div', { class: 'row small' }, h('span', { class: 'chip ok' }, '✓'), h('span', {}, c.concept))) : h('p', { class: 'muted' }, 'Une notion est « maîtrisée » quand sa carte est réussie plusieurs fois de suite avec un intervalle d\'au moins 7 jours.')),
      h('div', { class: 'card stack' }, h('h3', {}, 'Notions à revoir'), (weak.length || wk.length) ? [...weak.slice(0, 8).map(c => h('a', { class: 'list-item', href: `#/course/${c.courseId}/cards` }, h('span', { class: 'chip warn' }, '↻'), h('div', { class: 'grow' }, c.concept), h('span', { class: 'muted small' }, title(c.courseId)))), ...wk.map(c => h('a', { class: 'list-item', href: `#/course/${c.courseId}/quiz` }, h('span', { class: 'chip bad' }, '✗'), h('div', { class: 'grow' }, c.concept), h('span', { class: 'muted small' }, `quiz : ${c.wrong} erreur(s)`)))] : h('p', { class: 'muted' }, 'Rien à signaler pour le moment.')),
      h('div', { class: 'card stack' }, h('h3', {}, 'Derniers quiz'), results.length ? results.slice(0, 8).map(r => h('div', { class: 'list-item' }, h('span', { class: 'chip ' + (r.score / r.total >= .7 ? 'ok' : 'warn') }, `${r.score}/${r.total}`), h('div', { class: 'grow' }, title(r.courseId)), h('span', { class: 'muted small' }, new Date(r.ts).toLocaleDateString('fr-FR')))) : h('p', { class: 'muted' }, 'Aucun quiz passé.'))));
}
