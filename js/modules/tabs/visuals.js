import { h, icon, toast, modal, confirmBox, download, esc, fmtDateTime } from '../../core/ui.js';
import { db, uid, logActivity } from '../../core/db.js';
import { TYPES, STYLES, DETAIL, buildSpec, render, notionList, textFields, svgToPng } from '../../logic/visuals.js';
import { aiStatus, generateImage } from '../../services/ai.js';

export default async function (area, course) {
  const k = course.knowledge, notions = notionList(k);
  const o = { type: 'mindmap', style: 'info', detail: 2, qty: 6, a: notions[0] || '', b: notions[1] || '' };
  let current = null; // {id?, spec, style, aiImage?}
  const stage = h('div', { class: 'vis-stage', hidden: true }), msg = h('div'), actions = h('div', { class: 'row noprint', hidden: true });
  const saved = h('div', { class: 'grid g3' }), ai = await aiStatus();

  const typeBtns = Object.entries(TYPES).map(([key, t]) => h('button', { class: 'type-btn' + (key === o.type ? ' sel' : ''), 'aria-pressed': key === o.type, onclick: () => { o.type = key; typeBtns.forEach((b, i) => { const on = Object.keys(TYPES)[i] === key; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); }); notionBox.hidden = !(key === 'compare' || key === 'illustration'); bBox.hidden = key !== 'compare'; aLabel.textContent = key === 'compare' ? 'Notion A' : 'Notion à illustrer'; } },
    h('span', { html: icon(t.icon), style: { color: 'var(--primary)', fontSize: '1.4rem' } }), h('b', {}, t.label), h('small', {}, t.hint)));
  const notionSel = (key) => h('select', { 'aria-label': key, onchange: e => o[key] = e.target.value }, notions.map(n => h('option', { value: n, selected: n === o[key] }, n)));
  const aLabel = h('span', {}, 'Notion A'); const notionBox = h('div', { class: 'grid g2', hidden: true }, h('label', { class: 'f' }, aLabel, notionSel('a')));
  const bBox = h('label', { class: 'f', hidden: true }, h('span', {}, 'Notion B'), notionSel('b')); notionBox.append(bBox);
  const styleSel = h('select', { 'aria-label': 'Style graphique', onchange: e => { o.style = e.target.value; if (current) draw(); } }, Object.entries(STYLES).map(([key, s]) => h('option', { value: key }, s.label)));
  const detail = h('div', { class: 'pill-row' }, Object.entries(DETAIL).map(([d, v]) => h('button', { class: 'pill' + (+d === o.detail ? ' sel' : ''), onclick: e => { o.detail = +d; [...e.target.parentNode.children].forEach(b => b.classList.toggle('sel', b === e.target)); } }, v.label)));
  const qtyLab = h('span', { class: 'chip p' }, o.qty + ' éléments');
  const qty = h('input', { type: 'range', min: 3, max: 10, value: o.qty, oninput: e => { o.qty = +e.target.value; qtyLab.textContent = o.qty + ' éléments'; } });

  function draw() {
    const svg = render(current.spec, current.style || o.style); current.style = o.style; current.svg = svg;
    stage.replaceChildren(); if (current.aiImage) stage.append(h('div', { class: 'noprint notice', style: { margin: '8px' } }, h('span', { html: icon('sparkles') }), 'Image générée par IA : vérifie qu\'elle correspond bien à ton cours. Les textes fiables sont ceux du schéma ci-dessous, tirés de ton cours.'), h('img', { src: current.aiImage, alt: "Illustration générée par IA", style: { maxWidth: '420px', width: '100%', display: 'block', margin: '8px auto', borderRadius: '16px' } }));
    stage.append(h('div', { html: svg })); stage.hidden = false; actions.hidden = false;
  }
  function generate() {
    const spec = buildSpec(course, o.type, { detail: o.detail, qty: o.qty, a: o.a, b: o.b });
    msg.replaceChildren(); if (spec.error) { stage.hidden = true; actions.hidden = true; current = null; return msg.append(h('div', { class: 'notice warn', role: 'alert' }, h('span', { html: icon('alert') }), spec.error)); }
    if (spec.warn) msg.append(h('div', { class: 'notice warn' }, h('span', { html: icon('alert') }), spec.warn));
    current = { spec, style: o.style }; draw(); stage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  const fileName = ext => `${course.title.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}-${current.spec.type}.${ext}`;

  async function correct() {
    const fields = textFields(current.spec);
    const res = await modal(close => { const inputs = fields.map(f => { const v = f.get(); const long = String(v).length > 70; return { f, el: long ? h('textarea', { rows: 3, style: { minHeight: '70px' } }, v) : h('input', { value: v }) }; });
      return h('div', { class: 'stack' }, h('h3', {}, 'Vérifier et corriger les textes'), h('p', { class: 'muted small' }, 'Compare avec ton cours : les dates, noms et définitions doivent être exacts. Le visuel est redessiné avec tes corrections.'),
        h('div', { style: { maxHeight: '55vh', overflow: 'auto' } }, inputs.map(({ f, el }) => h('label', { class: 'f' }, h('span', {}, f.label), el))),
        h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn', onclick: () => close(false) }, 'Annuler'), h('button', { class: 'btn primary', onclick: () => { inputs.forEach(({ f, el }) => f.set(el.value)); close(true); } }, 'Appliquer'))); }, { wide: true, label: 'Corriger les textes' });
    if (res) { draw(); toast('Textes corrigés', 'ok'); }
  }
  async function save() {
    const rec = { id: current.id || uid(), courseId: course.id, ts: Date.now(), spec: current.spec, style: current.style, type: current.spec.type, aiImage: current.aiImage || null };
    await db.put('visuals', rec); current.id = rec.id; await logActivity('visual', `${TYPES[rec.type].label} créé : ${course.title}`, `#/course/${course.id}/visuals`); toast('Visuel enregistré', 'ok'); drawSaved();
  }
  async function drawSaved() {
    const list = (await db.all('visuals')).filter(v => v.courseId === course.id).sort((a, b) => b.ts - a.ts); saved.replaceChildren();
    if (!list.length) return saved.append(h('p', { class: 'muted' }, 'Aucun visuel enregistré pour ce cours.'));
    list.forEach(v => saved.append(h('div', { class: 'card flat stack' }, h('div', { class: 'vis-stage', style: { maxHeight: '170px', overflow: 'hidden' }, html: render(v.spec, v.style) }), h('div', { class: 'row spread' }, h('div', {}, h('b', {}, TYPES[v.type].label), h('div', { class: 'muted small' }, `${STYLES[v.style].label} · ${fmtDateTime(v.ts)}`)),
      h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => { current = { ...v }; o.style = v.style; styleSel.value = v.style; msg.replaceChildren(); draw(); stage.scrollIntoView({ behavior: 'smooth' }); } }, 'Ouvrir'),
        h('button', { class: 'btn sm danger', 'aria-label': 'Supprimer', onclick: async () => { if (await confirmBox('Supprimer ce visuel ?', 'Cette action est définitive.')) { await db.del('visuals', v.id); drawSaved(); } } }, h('span', { html: icon('trash') })))))));
  }

  area.append(
    h('div', { class: 'card stack noprint' }, h('h3', {}, 'Transformer ce cours en support visuel'),
      h('div', { class: 'type-grid', role: 'group', 'aria-label': 'Type de support' }, typeBtns), notionBox,
      h('div', { class: 'grid g3' }, h('label', { class: 'f' }, h('span', {}, 'Style graphique'), styleSel), h('div', { class: 'f' }, h('span', { class: 'muted', style: { display: 'block', fontWeight: 600, fontSize: '.88rem', marginBottom: '5px' } }, 'Niveau de détail'), detail), h('label', { class: 'f' }, h('span', {}, 'Quantité d\'informations : ', qtyLab), qty)),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: generate }, h('span', { html: icon('sparkles') }), 'Générer le visuel'),
        h('span', { class: 'muted small' }, 'Généré localement dans ton navigateur à partir des phrases de ton cours (rien n\'est inventé).')),
      ai.image ? h('div', { class: 'notice' }, h('span', { html: icon('image') }), h('div', {}, h('b', {}, 'Image IA disponible. '), "Après avoir généré un visuel, tu peux demander une illustration créée par l'IA.")) :
        h('div', { class: 'notice' }, h('span', { html: icon('info') }), h('div', {}, h('b', {}, "Génération d'images par IA non configurée. "), ai.server ? 'Ajoute IMAGE_API_KEY dans le fichier .env puis relance le serveur (voir README). ' : "Le serveur local n'est pas lancé (lance server\\start.cmd). ", 'En attendant, les schémas locaux ci-dessous fonctionnent normalement.'))),
    msg, h('div', { style: { height: '16px' } }), actions, h('div', { style: { height: '10px' } }), stage, h('h3', { style: { marginTop: '28px' }, class: 'noprint' }, 'Mes visuels enregistrés'), saved);
  actions.append(...[h('button', { class: 'btn', onclick: correct }, h('span', { html: icon('edit') }), 'Vérifier / corriger les textes'), h('button', { class: 'btn', onclick: save }, h('span', { html: icon('check') }), 'Enregistrer'),
    h('button', { class: 'btn', onclick: () => download(fileName('svg'), current.svg, 'image/svg+xml') }, h('span', { html: icon('download') }), 'SVG'),
    h('button', { class: 'btn', onclick: async () => { try { download(fileName('png'), await svgToPng(current.svg)); } catch (e) { toast(e.message, 'err'); } } }, h('span', { html: icon('download') }), 'PNG'),
    h('button', { class: 'btn', onclick: () => print() }, h('span', { html: icon('print') }), 'Imprimer'),
    ai.image ? h('button', { class: 'btn primary', onclick: async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Génération…'; try { current.aiImage = await generateImage(current.spec, course); draw(); toast('Image générée', 'ok'); } catch (er) { toast(er.message, 'err'); } b.disabled = false; b.textContent = 'Illustration IA'; } }, 'Illustration IA') : null].filter(Boolean));
  await drawSaved();
}
