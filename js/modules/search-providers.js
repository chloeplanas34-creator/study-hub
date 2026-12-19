import { registerSearch } from '../core/search.js';
import { db } from '../core/db.js';
import { normalize } from '../logic/analyze.js';

export function register() {
  // pages
  registerSearch(async q => [['Accueil', '#/', 'home'], ['MEMORIZ', '#/memoriz', 'brain'], ['ORIENT+', '#/orient', 'compass'], ['HISTOMAP', '#/histomap', 'map'], ['Ma bibliothèque', '#/library', 'book'], ['Ma progression', '#/progress', 'chart'], ['Paramètres', '#/settings', 'settings'], ['Importer un cours', '#/import', 'upload']]
    .filter(([t]) => normalize(t).includes(q)).map(([title, href, icon]) => ({ group: 'Pages', title, href, icon })));
  // cours : titre, chapitre, mots-clés, texte
  registerSearch(async q => (await db.all('courses')).filter(c => normalize([c.title, c.chapter, c.subject, (c.keywords || []).join(' '), c.text].join(' ')).includes(q))
    .map(c => ({ group: 'Cours', title: c.title, hint: c.subject, href: '#/course/' + c.id, icon: 'book' })));
  // métiers (ORIENT+) : données chargées seulement à la première recherche
  registerSearch(async q => { const { JOBS, CATS } = await import('../data/orient-data.js');
    return JOBS.filter(j => normalize([j.n, j.d, j.q.join(' ')].join(' ')).includes(q)).slice(0, 6).map(j => ({ group: 'Métiers', title: j.n, hint: CATS.find(c => c.id === j.c).n, href: '#/orient/job/' + j.id, icon: 'compass' })); });
  // HISTOMAP : événements, personnages, pays
  registerSearch(async q => { const { EVENTS, FIGURES } = await import('../data/histo-data.js'), { COUNTRIES } = await import('../data/countries.js');
    return [
      ...EVENTS.filter(e => normalize(e.title + ' ' + e.text + ' ' + e.place + ' ' + e.date).includes(q)).slice(0, 4).map(e => ({ group: 'Histoire', title: e.title, hint: e.date, href: '#/histomap/event/' + e.id, icon: 'time' })),
      ...FIGURES.filter(f => normalize(f.name + ' ' + f.role + ' ' + f.country).includes(q)).slice(0, 4).map(f => ({ group: 'Histoire', title: f.name, hint: `${f.b}-${f.d}`, href: '#/histomap/figures/' + f.id, icon: 'star' })),
      ...Object.values(COUNTRIES).filter(c => c.cont && normalize(c.name + ' ' + c.capital).includes(q)).slice(0, 3).map(c => ({ group: 'Géographie', title: c.name, hint: c.capital, href: '#/histomap', icon: 'map' })),
    ]; });
  // flashcards
  registerSearch(async q => (await db.all('cards')).filter(c => normalize(c.q + ' ' + c.a).includes(q)).slice(0, 6)
    .map(c => ({ group: 'Flashcards', title: c.q.slice(0, 70), href: `#/course/${c.courseId}/cards`, icon: 'cards' })));
}
