import { registerSearch } from '../core/search.js';
import { db } from '../core/db.js';
import { normalize } from '../logic/analyze.js';

export function register() {
  // pages
  registerSearch(async q => [['Accueil', '#/', 'home'], ['MEMORIZ', '#/memoriz', 'brain'], ['ORIENT+ (à venir)', '#/orient', 'compass'], ['HISTOMAP (à venir)', '#/histomap', 'map'], ['Ma bibliothèque', '#/library', 'book'], ['Ma progression', '#/progress', 'chart'], ['Paramètres', '#/settings', 'settings'], ['Importer un cours', '#/import', 'upload']]
    .filter(([t]) => normalize(t).includes(q)).map(([title, href, icon]) => ({ group: 'Pages', title, href, icon })));
  // cours : titre, chapitre, mots-clés, texte
  registerSearch(async q => (await db.all('courses')).filter(c => normalize([c.title, c.chapter, c.subject, (c.keywords || []).join(' '), c.text].join(' ')).includes(q))
    .map(c => ({ group: 'Cours', title: c.title, hint: c.subject, href: '#/course/' + c.id, icon: 'book' })));
  // flashcards
  registerSearch(async q => (await db.all('cards')).filter(c => normalize(c.q + ' ' + c.a).includes(q)).slice(0, 6)
    .map(c => ({ group: 'Flashcards', title: c.q.slice(0, 70), href: `#/course/${c.courseId}/cards`, icon: 'cards' })));
}
