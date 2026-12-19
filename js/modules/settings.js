import { h, icon, toast, confirmBox, download } from '../core/ui.js';
import { db, getSettings, saveSettings } from '../core/db.js';
import { aiStatus } from '../services/ai.js';
import { applyTheme } from '../main.js';

export default async function (root) {
  root.dataset.title = 'Paramètres';
  const s = await getSettings(), ai = await aiStatus(true);
  const name = h('input', { value: s.name, maxlength: 30, placeholder: 'Ton prénom (facultatif)', 'aria-label': 'Prénom' });
  const size = h('input', { type: 'number', min: 5, max: 60, value: s.sessionSize }), np = h('input', { type: 'number', min: 0, max: 50, value: s.newPerDay });
  let theme = s.theme;
  const tb = [['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']].map(([k, l]) => h('button', { class: 'pill' + (k === theme ? ' sel' : ''), onclick: async e => { theme = k; tb.forEach(b => b.classList.toggle('sel', b === e.target)); applyTheme(k); } }, l));
  const file = h('input', { type: 'file', accept: '.json', hidden: true, onchange: async () => { try { const o = JSON.parse(await file.files[0].text()); if (!(await confirmBox('Restaurer cette sauvegarde ?', 'Toutes les données actuelles seront remplacées.', 'Restaurer'))) return; await db.importAll(o); toast('Sauvegarde restaurée', 'ok'); setTimeout(() => location.reload(), 600); } catch (e) { toast(e.message || 'Fichier invalide', 'err'); } } });
  const row = (ok, label, txt) => h('div', { class: 'row' }, h('span', { class: 'chip ' + (ok ? 'ok' : '') }, (ok ? '● ' : '○ ') + label), h('span', { class: 'muted small' }, txt));
  root.append(h('div', { class: 'page-head' }, h('h1', {}, 'Paramètres')),
    h('div', { class: 'grid g2', style: { alignItems: 'start' } },
      h('div', { class: 'card stack' }, h('h3', {}, 'Profil et apparence'), h('label', { class: 'f' }, h('span', {}, 'Prénom (stocké uniquement sur cet appareil)'), name), h('div', {}, h('b', {}, 'Thème'), h('div', { class: 'pill-row', style: { marginTop: '6px' } }, tb)),
        h('div', { class: 'grid g2' }, h('label', { class: 'f' }, h('span', {}, 'Cartes par séance'), size), h('label', { class: 'f' }, h('span', {}, 'Nouvelles cartes par jour'), np)),
        h('p', { class: 'muted small' }, 'Des séances courtes et régulières sont plus efficaces : évite de monter ces valeurs trop haut.'),
        h('button', { class: 'btn primary', onclick: async () => { await saveSettings({ ...s, name: name.value.trim(), theme, sessionSize: Math.max(5, Math.min(60, +size.value || 20)), newPerDay: Math.max(0, Math.min(50, +np.value || 0)) }); toast('Paramètres enregistrés', 'ok'); } }, 'Enregistrer')),
      h('div', { class: 'card stack' }, h('h3', {}, 'Services externes'),
        row(ai.server, 'Serveur local', ai.server ? 'Connecté.' : "Non détecté : lance server\\start.cmd pour activer l'IA (le reste fonctionne sans)."),
        row(ai.chat, 'IA conversation', ai.chat ? 'Configurée (clé lue côté serveur).' : 'Non configurée : ajoute ANTHROPIC_API_KEY dans .env.'),
        row(ai.image, 'Images IA', ai.image ? 'Configurées.' : 'Non configurées : ajoute IMAGE_API_KEY dans .env.'),
        h('p', { class: 'muted small' }, 'Les clés ne sont jamais saisies ni stockées dans le navigateur : elles vivent dans le fichier .env, lu par le serveur uniquement. Voir README.md.')),
      h('div', { class: 'card stack' }, h('h3', {}, 'Mes données'), h('p', { class: 'muted small' }, 'Tout est stocké dans ce navigateur (IndexedDB). Fais une sauvegarde pour changer d\'appareil ou avant de vider ton navigateur.'),
        h('div', { class: 'row' }, h('button', { class: 'btn', onclick: async () => { download(`study-hub-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await db.exportAll()), 'application/json'); toast('Sauvegarde téléchargée', 'ok'); } }, h('span', { html: icon('download') }), 'Exporter'), h('button', { class: 'btn', onclick: () => file.click() }, h('span', { html: icon('upload') }), 'Importer'), file)),
      h('div', { class: 'card stack' }, h('h3', {}, 'Zone sensible'), h('button', { class: 'btn danger', onclick: async () => { if (await confirmBox('Effacer toutes les données ?', 'Cours, flashcards, quiz, visuels et paramètres seront supprimés définitivement de cet appareil.', 'Tout effacer')) { await db.wipe(); localStorage.removeItem('sh-theme'); toast('Données effacées'); setTimeout(() => location.href = '#/', 400); setTimeout(() => location.reload(), 500); } } }, h('span', { html: icon('trash') }), 'Effacer toutes mes données'))));
}
