import { h, icon, toast, confirmBox, ago, modal } from '../core/ui.js';
import { listCourses, listFolders, deleteCourse } from '../core/courses.js';
import { db, uid } from '../core/db.js';
import { normalize } from '../logic/analyze.js';
import { dueCount } from '../logic/flashcards.js';

export default async function (root) {
  root.dataset.title = 'Ma bibliothèque';
  let courses = await listCourses(), folders = await listFolders();
  const st = { q: '', subject: '', folder: '' };
  const list = h('div', { class: 'grid g3' });
  const q = h('input', { type: 'search', placeholder: 'Filtrer mes cours…', 'aria-label': 'Filtrer', oninput: e => { st.q = normalize(e.target.value); draw(); } });
  const subj = h('select', { 'aria-label': 'Matière', onchange: e => { st.subject = e.target.value; draw(); } });
  const fold = h('select', { 'aria-label': 'Dossier', onchange: e => { st.folder = e.target.value; draw(); } });
  const bar = h('div', { class: 'row', style: { marginBottom: '16px' } }, h('div', { style: { flex: '2 1 220px' } }, q), h('div', { style: { flex: '1 1 150px' } }, subj), h('div', { style: { flex: '1 1 150px' } }, fold));
  function filters() {
    subj.replaceChildren(h('option', { value: '' }, 'Toutes les matières'), ...[...new Set(courses.map(c => c.subject))].filter(Boolean).sort().map(s => h('option', { value: s, selected: s === st.subject }, s)));
    fold.replaceChildren(h('option', { value: '' }, 'Tous les dossiers'), ...folders.map(f => h('option', { value: f.id, selected: f.id === st.folder }, f.name)), h('option', { value: '__none' }, 'Sans dossier'));
  }
  async function draw() {
    const counts = {}; for (const c of courses) counts[c.id] = await dueCount(c.id);
    const shown = courses.filter(c => (!st.subject || c.subject === st.subject) && (!st.folder || (st.folder === '__none' ? !c.folderId : c.folderId === st.folder)) &&
      (!st.q || normalize([c.title, c.chapter, c.subject, (c.keywords || []).join(' '), c.text].join(' ')).includes(st.q)));
    list.replaceChildren();
    if (!shown.length) list.append(h('div', { class: 'empty', style: { gridColumn: '1/-1' } }, courses.length ? 'Aucun cours ne correspond à ce filtre.' : h('div', {}, h('h3', {}, 'Ta bibliothèque est vide'), h('p', {}, 'Importe un premier cours pour commencer.'), h('a', { class: 'btn primary', href: '#/import' }, h('span', { html: icon('plus') }), 'Importer un cours'))));
    shown.forEach(c => { const cnt = counts[c.id], f = folders.find(x => x.id === c.folderId);
      list.append(h('div', { class: 'card stack', style: { position: 'relative' } },
        h('div', { class: 'row spread' }, h('span', { class: 'chip p' }, c.subject || 'Autre'), f ? h('span', { class: 'chip' }, h('span', { html: icon('folder') }), f.name) : null),
        h('h3', { style: { margin: 0 } }, h('a', { href: '#/course/' + c.id, style: { color: 'inherit' } }, c.title)),
        c.chapter ? h('div', { class: 'muted small' }, c.chapter) : null,
        h('div', {}, (c.keywords || []).slice(0, 5).map(k => h('span', { class: 'chip kw' }, k))),
        h('div', { class: 'row small muted' }, h('span', {}, `${cnt.total} cartes`), cnt.due ? h('span', { class: 'chip warn' }, `${cnt.due} à réviser`) : null, h('span', { style: { marginLeft: 'auto' } }, ago(c.updated))),
        h('div', { class: 'row' }, h('a', { class: 'btn sm primary', href: '#/course/' + c.id }, 'Ouvrir'),
          h('button', { class: 'btn sm danger', 'aria-label': 'Supprimer ' + c.title, onclick: async () => { if (await confirmBox('Supprimer ce cours ?', `« ${c.title} » ainsi que ses flashcards, visuels et résultats seront supprimés définitivement.`)) { await deleteCourse(c.id); courses = await listCourses(); toast('Cours supprimé'); filters(); draw(); } } }, h('span', { html: icon('trash') }))))); });
  }
  async function manageFolders() {
    await modal(close => { const body = h('div', { class: 'stack' });
      const render = async () => { folders = await listFolders(); body.replaceChildren(h('h3', {}, 'Mes dossiers'),
        ...folders.map(f => h('div', { class: 'row spread' }, h('span', {}, h('span', { html: icon('folder') }), ' ' + f.name + ` (${courses.filter(c => c.folderId === f.id).length})`), h('span', { class: 'row' },
          h('button', { class: 'btn sm', onclick: async () => { const n = prompt('Nouveau nom du dossier', f.name); if (n?.trim()) { await db.put('folders', { ...f, name: n.trim() }); render(); } } }, 'Renommer'),
          h('button', { class: 'btn sm danger', onclick: async () => { if (await confirmBox('Supprimer ce dossier ?', 'Les cours qu\'il contient sont conservés (ils passent « sans dossier »).')) { for (const c of courses.filter(c => c.folderId === f.id)) { c.folderId = null; await db.put('courses', c); } await db.del('folders', f.id); render(); } } }, 'Supprimer')))),
        folders.length ? null : h('p', { class: 'muted' }, 'Aucun dossier pour le moment.'),
        h('div', { class: 'row' }, h('input', { id: 'nf', placeholder: 'Nom du nouveau dossier', maxlength: 60, style: { flex: 1 } }), h('button', { class: 'btn primary', onclick: async () => { const v = document.getElementById('nf').value.trim(); if (!v) return; await db.put('folders', { id: uid(), name: v }); render(); } }, 'Créer')),
        h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn', onclick: () => close() }, 'Fermer'))); };
      render(); return body; }, { label: 'Dossiers' });
    courses = await listCourses(); filters(); draw();
  }
  root.append(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Ma bibliothèque'), h('p', { class: 'muted', style: { margin: 0 } }, 'Tous tes cours, rangés par matière et par dossier.')),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: manageFolders }, h('span', { html: icon('folder') }), 'Dossiers'), h('a', { class: 'btn primary', href: '#/import' }, h('span', { html: icon('plus') }), 'Importer un cours'))), bar, list);
  filters(); await draw();
}
