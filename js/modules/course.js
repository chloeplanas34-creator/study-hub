import { h, icon, toast, confirmBox } from '../core/ui.js';
import { getCourse, saveCourse, touchCourse, deleteCourse, listFolders } from '../core/courses.js';
import { SUBJECTS } from '../logic/analyze.js';
import { dueCount } from '../logic/flashcards.js';

const TABS = [['overview', 'Le cours', 'book'], ['fiche', 'Fiche', 'file'], ['cards', 'Flashcards', 'cards'], ['quiz', 'Quiz', 'quiz'], ['visuals', 'Visuels', 'image']];

export default async function (root, m) {
  const id = m[0], tab = TABS.some(t => t[0] === m[1]) ? m[1] : 'overview';
  const course = await touchCourse(id);
  if (!course) { root.append(h('div', { class: 'empty' }, h('h2', {}, 'Cours introuvable'), h('p', {}, "Il a peut-être été supprimé."), h('a', { class: 'btn primary', href: '#/library' }, 'Ma bibliothèque'))); return; }
  root.dataset.title = course.title;
  const cnt = await dueCount(id);
  root.append(
    h('div', { class: 'crumbs' }, h('a', { href: '#/library' }, 'Bibliothèque'), ' › ', course.title),
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, course.title), h('div', { class: 'row' }, h('span', { class: 'chip p' }, course.subject || 'Autre'), course.chapter ? h('span', { class: 'chip' }, course.chapter) : null, cnt.due ? h('span', { class: 'chip warn' }, `${cnt.due} carte(s) à réviser`) : null))),
    h('div', { class: 'tabs', role: 'tablist' }, TABS.map(([k, l, i]) => h('a', { href: `#/course/${id}/${k}`, class: k === tab ? 'active' : '', role: 'tab', 'aria-selected': k === tab }, h('span', { html: icon(i) }), l))));
  const area = h('div'); root.append(area);
  if (tab === 'overview') return overview(area, course);
  const mod = await import(`./tabs/${tab}.js`); return mod.default(area, course);
}

async function overview(area, course) {
  const folders = await listFolders(); let k = course.knowledge;
  let editing = false;
  const draw = () => {
    area.replaceChildren();
    if (!editing) {
      area.append(h('div', { class: 'grid g2', style: { alignItems: 'start' } },
        h('div', { class: 'card stack' }, h('h3', {}, 'Ce que l\'application a trouvé dans ton cours'),
          h('div', { class: 'grid g4' }, [[k.stats.words, 'mots'], [k.definitions.length, 'définitions'], [k.events.length, 'dates'], [k.formulas.length, 'formules']].map(([n, l]) => h('div', { class: 'stat' }, h('b', {}, n), h('span', {}, l)))),
          h('div', {}, h('b', {}, 'Mots-clés : '), (course.keywords || []).map(w => h('span', { class: 'chip p kw' }, w))),
          k.sections.filter(s => s.heading).length ? h('div', {}, h('b', {}, 'Plan détecté'), h('ol', {}, k.sections.filter(s => s.heading).map(s => h('li', {}, s.heading)))) : null,
          h('p', { class: 'muted small' }, "Détection automatique à partir du texte (sans IA) : si une définition ou une date manque, c'est que la phrase n'a pas une forme reconnue. Tu peux modifier le texte pour l'améliorer."),
          course.source ? h('p', { class: 'muted small' }, `Source : ${course.source} (${course.method})`) : null,
          h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { editing = true; draw(); } }, h('span', { html: icon('edit') }), 'Modifier le cours'),
            h('button', { class: 'btn danger', onclick: async () => { if (await confirmBox('Supprimer ce cours ?', 'Ses flashcards, visuels et résultats seront aussi supprimés.')) { await deleteCourse(course.id); toast('Cours supprimé'); location.hash = '#/library'; } } }, h('span', { html: icon('trash') }), 'Supprimer'))),
        h('div', { class: 'card' }, h('h3', {}, 'Texte du cours'), h('div', { style: { whiteSpace: 'pre-wrap', maxHeight: '60vh', overflow: 'auto' } }, course.text))),
        h('div', { class: 'grid g4', style: { marginTop: '16px' } }, [['fiche', 'Fiche de révision', 'file', 'Courte ou complète, imprimable'], ['cards', 'Flashcards', 'cards', 'Répétition espacée'], ['quiz', 'Quiz', 'quiz', '6 formats de questions'], ['visuals', 'Visuels', 'image', 'Carte mentale, frise, BD…']].map(([t, l, i, d]) =>
          h('a', { class: 'card mod', href: `#/course/${course.id}/${t}` }, h('span', { class: 'big a', html: icon(i) }), h('b', {}, l), h('span', { class: 'muted small' }, d)))),
        h('div', { class: 'notice', style: { marginTop: '16px' } }, h('span', { html: icon('bot') }), h('div', {}, h('b', {}, 'Professeur Pixel '), "(enseigne ton cours à un élève virtuel en 3D) arrive à l'étape 3 du développement.")));
      return;
    }
    const f = { title: h('input', { value: course.title }), subject: h('select', {}, [...Object.keys(SUBJECTS), 'Autre'].map(s => h('option', { value: s, selected: s === course.subject }, s))), chapter: h('input', { value: course.chapter || '' }),
      keywords: h('input', { value: (course.keywords || []).join(', ') }), folder: h('select', {}, h('option', { value: '' }, '— Aucun —'), folders.map(d => h('option', { value: d.id, selected: d.id === course.folderId }, d.name))), text: h('textarea', { style: { minHeight: '320px' } }, course.text) };
    area.append(h('div', { class: 'card stack' }, h('h3', {}, 'Modifier le cours'),
      h('div', { class: 'grid g2' }, h('label', { class: 'f' }, h('span', {}, 'Titre'), f.title), h('label', { class: 'f' }, h('span', {}, 'Matière'), f.subject), h('label', { class: 'f' }, h('span', {}, 'Chapitre'), f.chapter), h('label', { class: 'f' }, h('span', {}, 'Dossier'), f.folder)),
      h('label', { class: 'f' }, h('span', {}, 'Mots-clés (virgules)'), f.keywords), h('label', { class: 'f' }, h('span', {}, 'Texte'), f.text),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { editing = false; draw(); } }, 'Annuler'), h('button', { class: 'btn primary', onclick: async () => {
        if (f.text.value.trim().length < 30) return toast('Texte trop court.', 'err');
        Object.assign(course, { title: f.title.value.trim() || course.title, subject: f.subject.value, chapter: f.chapter.value.trim(), folderId: f.folder.value || null, text: f.text.value.trim(), keywords: f.keywords.value.split(',').map(s => s.trim()).filter(Boolean) });
        await saveCourse(course); k = course.knowledge; editing = false; toast('Cours enregistré · flashcards mises à jour', 'ok'); draw(); } }, 'Enregistrer'))));
  };
  draw();
}
