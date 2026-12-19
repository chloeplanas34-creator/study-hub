import { h, icon, toast, $ } from '../core/ui.js';
import { extractFile, ACCEPT } from '../services/extract.js';
import { analyze, SUBJECTS } from '../logic/analyze.js';
import { saveCourse, listFolders } from '../core/courses.js';
import { db, uid } from '../core/db.js';
import { syncCards } from '../logic/flashcards.js';
import { CONFIG } from '../config.js';

export default async function (root) {
  root.dataset.title = 'Importer un cours';
  const folders = await listFolders();
  let mode = 'file', extracted = null; // extracted = {text, method, warnings, sourceName}
  const body = h('div');
  root.append(h('div', { class: 'crumbs' }, h('a', { href: '#/memoriz' }, 'MEMORIZ'), ' › Importer un cours'),
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Importer un cours'), h('p', { class: 'muted' }, "PDF, photo de cours, texte collé ou fichier texte. Le texte est extrait puis tu peux le relire avant d'enregistrer."))), body);

  function stepSource() {
    body.innerHTML = '';
    const tabs = h('div', { class: 'tabs', role: 'tablist' }, [['file', 'Fichier ou photo', 'upload'], ['paste', 'Copier-coller du texte', 'copy']].map(([k, l, i]) =>
      h('button', { role: 'tab', class: mode === k ? 'active' : '', 'aria-selected': mode === k, onclick: () => { mode = k; stepSource(); } }, h('span', { html: icon(i) }), l)));
    body.append(tabs);
    if (mode === 'file') {
      const status = h('div', { class: 'stack', 'aria-live': 'polite' });
      const input = h('input', { type: 'file', accept: ACCEPT, multiple: true, hidden: true, onchange: () => go([...input.files]) });
      const drop = h('div', { class: 'drop', tabindex: 0, role: 'button', 'aria-label': 'Choisir des fichiers', onclick: () => input.click(), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } },
        ondragover: e => { e.preventDefault(); drop.classList.add('over'); }, ondragleave: () => drop.classList.remove('over'), ondrop: e => { e.preventDefault(); drop.classList.remove('over'); go([...e.dataTransfer.files]); } },
        h('div', { html: icon('upload'), style: { fontSize: '2rem', color: 'var(--primary)' } }), h('h3', {}, 'Dépose ton cours ici'), h('p', { class: 'muted' }, 'ou clique pour choisir · PDF, images (JPG, PNG…), .txt, .md, .html, .rtf'), input);
      body.append(drop, h('p', { class: 'muted small' }, `Les PDF numériques sont lus directement. Les PDF scannés et les photos passent par la reconnaissance de texte (OCR), qui télécharge un module au premier usage (Internet requis). Taille max : ${CONFIG.limits.maxFileMB} Mo.`), status);
      async function go(files) {
        if (!files.length) return; drop.style.pointerEvents = 'none'; drop.style.opacity = .6; status.innerHTML = '';
        const texts = [], warns = []; let method = 'text', ok = 0;
        for (const f of files) {
          const line = h('div', { class: 'card flat' }, h('div', { class: 'row' }, h('span', { class: 'spinner' }), h('b', {}, f.name)), h('div', { class: 'muted small', 'data-s': 1 }, 'Démarrage…'), h('div', { class: 'progress', style: { marginTop: '8px' } }, h('i', { style: { width: '3%' } })));
          status.append(line);
          try {
            const r = await extractFile(f, (m, p) => { line.querySelector('[data-s]').textContent = m; if (p != null) line.querySelector('i').style.width = Math.max(3, Math.round(p * 100)) + '%'; });
            texts.push(files.length > 1 ? `# ${f.name}\n${r.text}` : r.text); warns.push(...r.warnings); if (r.method !== 'text') method = r.method; ok++;
            line.replaceChildren(h('div', { class: 'row' }, h('span', { html: icon('check'), style: { color: 'var(--ok)' } }), h('b', {}, f.name), h('span', { class: 'chip' }, r.method.toUpperCase()), h('span', { class: 'muted small' }, `${r.text.length} caractères`)));
          } catch (e) { line.className = 'notice bad'; line.replaceChildren(h('span', { html: icon('alert') }), h('div', {}, h('b', {}, f.name + ' : '), e.message)); }
        }
        drop.style.pointerEvents = ''; drop.style.opacity = '';
        if (ok) { extracted = { text: texts.join('\n\n'), method, warnings: [...new Set(warns)], sourceName: files.map(f => f.name).join(', ') }; setTimeout(stepReview, 500); }
      }
    } else {
      const ta = h('textarea', { rows: 14, placeholder: 'Colle ici le texte de ton cours…\n\nAstuce : mets un titre court sur une ligne, puis le texte. Les listes à tirets sont reconnues.', 'aria-label': 'Texte du cours', style: { minHeight: '260px' } });
      body.append(ta, h('div', { class: 'row', style: { marginTop: '12px' } }, h('button', { class: 'btn primary', onclick: () => { const t = ta.value.trim(); if (t.length < 30) return toast('Le texte est trop court (30 caractères minimum).', 'err'); extracted = { text: t, method: 'paste', warnings: [], sourceName: 'Texte collé' }; stepReview(); } }, 'Continuer', h('span', { html: icon('arrow') }))));
      ta.focus();
    }
  }

  function stepReview() {
    body.innerHTML = '';
    let k = analyze(extracted.text);
    const f = {
      title: h('input', { value: k.title, maxlength: 120, 'aria-label': 'Titre' }),
      subject: h('select', {}, [...Object.keys(SUBJECTS), 'Autre'].map(s => h('option', { value: s, selected: s === k.subject }, s))),
      chapter: h('input', { placeholder: 'ex. Chapitre 3 — La Première Guerre mondiale', maxlength: 120 }),
      keywords: h('input', { value: k.keywords.slice(0, 8).join(', '), 'aria-label': 'Mots-clés' }),
      folder: h('select', {}, h('option', { value: '' }, '— Aucun dossier —'), folders.map(d => h('option', { value: d.id }, d.name)), h('option', { value: '__new' }, '+ Nouveau dossier…')),
      newFolder: h('input', { placeholder: 'Nom du nouveau dossier', hidden: true, maxlength: 60 }),
    };
    f.folder.onchange = () => { f.newFolder.hidden = f.folder.value !== '__new'; if (!f.newFolder.hidden) f.newFolder.focus(); };
    const text = h('textarea', { rows: 16, style: { minHeight: '320px', fontFamily: 'inherit' }, 'aria-label': 'Texte extrait' }, extracted.text);
    const summary = h('div', { class: 'row small muted' });
    const refresh = () => { k = analyze(text.value); summary.replaceChildren(...[`${k.stats.words} mots`, `${k.definitions.length} définition(s)`, `${k.events.length} date(s)`, `${k.formulas.length} formule(s)`].map(t => h('span', { class: 'chip' }, t))); };
    text.addEventListener('input', refresh); refresh();
    const warn = extracted.warnings.map(w => h('div', { class: 'notice warn', role: 'alert' }, h('span', { html: icon('alert') }), w));
    body.append(
      h('div', { class: 'grid g2', style: { alignItems: 'start' } },
        h('div', { class: 'card' }, h('h3', {}, 'Informations du cours'),
          h('label', { class: 'f' }, h('span', {}, 'Titre'), f.title), h('label', { class: 'f' }, h('span', {}, 'Matière (suggérée automatiquement, modifiable)'), f.subject),
          h('label', { class: 'f' }, h('span', {}, 'Chapitre'), f.chapter), h('label', { class: 'f' }, h('span', {}, 'Mots-clés (séparés par des virgules)'), f.keywords),
          h('label', { class: 'f' }, h('span', {}, 'Dossier'), f.folder, f.newFolder),
          h('p', { class: 'muted small' }, 'Titre, matière et mots-clés sont des suggestions calculées à partir du texte : vérifie-les.')),
        h('div', { class: 'card' }, h('h3', {}, 'Texte du cours'), ...warn, h('p', { class: 'muted small' }, extracted.method === 'paste' ? 'Tu peux encore le modifier.' : `Texte extrait de : ${extracted.sourceName}. Corrige les erreurs éventuelles.`), text, summary)),
      h('div', { class: 'row', style: { marginTop: '16px', justifyContent: 'flex-end' } },
        h('button', { class: 'btn', onclick: () => { extracted = null; stepSource(); } }, 'Annuler'),
        h('button', { class: 'btn primary', id: 'saveBtn', onclick: save }, h('span', { html: icon('check') }), 'Enregistrer dans ma bibliothèque')));
    async function save() {
      const t = text.value.trim(); if (t.length < 30) return toast('Le texte est trop court.', 'err');
      const btn = $('#saveBtn'); btn.disabled = true;
      try {
        let folderId = f.folder.value;
        if (folderId === '__new') { const name = f.newFolder.value.trim(); if (!name) { btn.disabled = false; return toast('Donne un nom au dossier.', 'err'); } folderId = uid(); await db.put('folders', { id: folderId, name }); }
        const c = await saveCourse({ title: f.title.value.trim() || 'Cours sans titre', subject: f.subject.value, chapter: f.chapter.value.trim(), keywords: f.keywords.value.split(',').map(s => s.trim()).filter(Boolean), folderId: folderId || null, text: t, source: extracted.sourceName, method: extracted.method });
        const r = await syncCards(c);
        toast(`Cours enregistré · ${r.total} flashcards créées`, 'ok'); location.hash = '#/course/' + c.id;
      } catch (e) { btn.disabled = false; toast("Enregistrement impossible : " + e.message, 'err'); }
    }
  }
  stepSource();
}
