// Accès aux cours (bibliothèque) + analyse automatique à l'enregistrement.
import { db, uid, logActivity } from './db.js';
import { analyze } from '../logic/analyze.js';
import { syncCards } from '../logic/flashcards.js';

export const listCourses = async () => (await db.all('courses')).sort((a, b) => (b.updated || 0) - (a.updated || 0));
export const getCourse = id => db.get('courses', id);

export async function saveCourse(c, { log = true } = {}) {
  const isNew = !c.id; const now = Date.now();
  c.id ||= uid(); c.created ||= now; c.updated = now; c.knowledge = analyze(c.text);
  c.keywords = c.keywords?.length ? c.keywords : c.knowledge.keywords.slice(0, 8);
  await db.put('courses', c);
  if (log) await logActivity(isNew ? 'import' : 'edit', `${isNew ? 'Cours ajouté' : 'Cours modifié'} : ${c.title}`, `#/course/${c.id}`);
  if (!isNew) await syncCards(c); // met à jour les cartes si le texte a changé (n'efface jamais l'historique)
  return c;
}
export async function touchCourse(id) { const c = await getCourse(id); if (c) { c.opened = Date.now(); await db.put('courses', c); } return c; }

export async function deleteCourse(id) {
  await db.del('courses', id);
  for (const s of ['cards', 'visuals', 'quizResults', 'concepts', 'sessions']) { const ids = (await db.all(s)).filter(x => x.courseId === id).map(x => x.id); if (ids.length) await db.delMany(s, ids); }
  await db.del('kv', 'quizSeen:' + id);
}
export async function listFolders() { return (await db.all('folders')).sort((a, b) => a.name.localeCompare(b.name, 'fr')); }
