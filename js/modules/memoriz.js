import { h, icon } from '../core/ui.js';
import { listCourses } from '../core/courses.js';
import { dueCount } from '../logic/flashcards.js';
import { aiStatus } from '../services/ai.js';

export default async function (root) {
  root.dataset.title = 'MEMORIZ';
  const courses = await listCourses(), due = await dueCount(), ai = await aiStatus();
  const tools = [['upload', 'Importer un cours', 'PDF, photo (OCR), texte collé', '#/import', true], ['file', 'Fiches de révision', 'Courtes ou complètes, modifiables, imprimables', null, true], ['cards', 'Flashcards', 'Répétition espacée, 3 niveaux', null, true], ['quiz', 'Quiz', 'QCM, vrai/faux, réponses courtes, associations…', null, true], ['image', 'Visuels', 'Carte mentale, schéma, frise, BD, comparaison…', null, true], ['bot', 'Professeur Pixel', 'Enseigne ton cours à un élève virtuel en 3D', null, false]];
  root.append(h('div', { class: 'hero' }, h('h1', {}, 'MEMORIZ'), h('p', {}, 'Importe tes cours puis apprends-les de plusieurs façons : fiches, flashcards, quiz et supports visuels.')),
    h('div', { class: 'grid g3', style: { margin: '20px 0' } }, tools.map(([i, t, d, href, ready]) => {
      const target = href || (courses[0] ? `#/course/${courses[0].id}/${{ 'Fiches de révision': 'fiche', Flashcards: 'cards', Quiz: 'quiz', Visuels: 'visuals' }[t]}` : '#/import');
      const inner = [h('span', { class: 'big a', html: icon(i) }), h('div', { class: 'row spread' }, h('h3', { style: { margin: 0 } }, t), ready ? null : h('span', { class: 'chip' }, 'Étape 3')), h('span', { class: 'muted' }, d)];
      return ready ? h('a', { class: 'card mod', href: target }, ...inner) : h('div', { class: 'card mod', style: { opacity: .7 }, 'aria-disabled': 'true' }, ...inner); })),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card stack' }, h('h3', {}, 'Mes cours'), courses.length ? [...courses.slice(0, 5).map(c => h('a', { class: 'list-item', href: '#/course/' + c.id }, h('span', { html: icon('book') }), h('div', { class: 'grow' }, h('b', {}, c.title), h('div', { class: 'muted small' }, c.subject)))), h('a', { href: '#/library' }, 'Toute la bibliothèque →')] : h('div', { class: 'empty' }, h('p', {}, "Tu n'as pas encore de cours."), h('a', { class: 'btn primary', href: '#/import' }, 'Importer mon premier cours'))),
      h('div', { class: 'card stack' }, h('h3', {}, 'État des services'),
        h('div', { class: 'row' }, h('span', { class: 'chip ok' }, '● Local'), 'Import, fiches, flashcards, quiz et schémas fonctionnent sans IA ni Internet (sauf OCR au premier usage).'),
        h('div', { class: 'row' }, h('span', { class: 'chip ' + (ai.chat ? 'ok' : '') }, ai.chat ? '● IA conversation' : '○ IA conversation'), ai.chat ? 'Configurée.' : "Non configurée (nécessaire pour Professeur Pixel, étape 3)."),
        h('div', { class: 'row' }, h('span', { class: 'chip ' + (ai.image ? 'ok' : '') }, ai.image ? '● Images IA' : '○ Images IA'), ai.image ? 'Configurées.' : 'Non configurées : les schémas locaux sont utilisés.'),
        due.due ? h('div', { class: 'notice warn' }, `${due.due} flashcard(s) à réviser.`) : null)));
}
