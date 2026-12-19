import { h, icon, toast, confirmBox } from '../../core/ui.js';
import { db, logActivity } from '../../core/db.js';
import { generateFiche } from '../../logic/fiche.js';

export default async function (area, course) {
  let mode = 'short', editing = false, dirty = false;
  const parts = { defs: true, dates: true, formulas: true, examples: true };
  const key = () => `fiche:${course.id}:${mode}`;
  const sheet = h('div', { class: 'fiche', id: 'fiche-print' });
  const status = h('span', { class: 'muted small' });
  let saved = await db.kvGet(key(), null);

  const load = async () => { saved = await db.kvGet(key(), null); sheet.innerHTML = saved ? saved.html : generateFiche(course, { mode, parts }); status.textContent = saved ? `Fiche enregistrée` : 'Fiche générée (non enregistrée)'; dirty = !saved; };
  const save = async () => { await db.kvSet(key(), { html: sheet.innerHTML, ts: Date.now() }); dirty = false; status.textContent = 'Enregistrée ✓'; await logActivity('fiche', `Fiche ${mode === 'short' ? 'courte' : 'complète'} : ${course.title}`, `#/course/${course.id}/fiche`); };
  sheet.addEventListener('input', () => { dirty = true; status.textContent = 'Modifications non enregistrées…'; });
  sheet.addEventListener('focusout', () => { if (editing && dirty) save().catch(e => toast(e.message, 'err')); }); // sauvegarde automatique
  sheet.addEventListener('paste', e => { if (!editing) return; e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });

  const modeBtns = [['short', 'Courte'], ['full', 'Complète']].map(([m, l]) => h('button', { class: 'pill' + (m === mode ? ' sel' : ''), onclick: async () => { if (editing) return toast('Termine la modification avant de changer de fiche.'); mode = m; modeBtns.forEach((b, i) => b.classList.toggle('sel', ['short', 'full'][i] === m)); await load(); } }, l));
  const checks = [['defs', 'Définitions'], ['dates', 'Dates'], ['formulas', 'Formules'], ['examples', 'Exemples']].map(([k, l]) => h('label', { class: 'chip', style: { cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: true, style: { width: 'auto' }, onchange: e => { parts[k] = e.target.checked; } }), l));
  const editBtn = h('button', { class: 'btn', onclick: async () => { editing = !editing; sheet.contentEditable = editing; editBtn.replaceChildren(h('span', { html: icon(editing ? 'check' : 'edit') }), editing ? 'Terminer' : 'Modifier'); if (editing) sheet.focus(); else if (dirty) { await save(); toast('Fiche enregistrée', 'ok'); } } }, h('span', { html: icon('edit') }), 'Modifier');
  const regen = h('button', { class: 'btn', onclick: async () => { if (saved && !(await confirmBox('Régénérer la fiche ?', 'Tes modifications sur cette fiche seront remplacées.', 'Régénérer'))) return; await db.del('kv', key()); saved = null; sheet.innerHTML = generateFiche(course, { mode, parts }); dirty = false; status.textContent = 'Fiche régénérée (non enregistrée)'; } }, h('span', { html: icon('refresh') }), 'Régénérer');
  area.append(h('div', { class: 'card flat noprint', style: { marginBottom: '16px' } }, h('div', { class: 'row spread' },
    h('div', { class: 'row' }, h('b', {}, 'Type :'), h('div', { class: 'pill-row' }, modeBtns), h('b', { style: { marginLeft: '8px' } }, 'Contenu :'), checks), status),
    h('div', { class: 'row', style: { marginTop: '12px' } }, regen, editBtn, h('button', { class: 'btn', onclick: async () => { await save(); toast('Fiche enregistrée', 'ok'); } }, h('span', { html: icon('check') }), 'Enregistrer'), h('button', { class: 'btn primary', onclick: () => print() }, h('span', { html: icon('print') }), 'Imprimer / PDF'))), sheet);
  await load();
  return () => { if (editing && dirty) save().catch(() => { }); };
}
