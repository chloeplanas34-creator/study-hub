// Point d'entrée : coque de l'application (menu, thème, routeur, recherche).
import { h, icon, $, toast } from './core/ui.js';
import { getSettings } from './core/db.js';
import { initSearch } from './core/search.js';

const NAV = [
  { href: '#/', label: 'Accueil', icon: 'home', key: 'home' },
  { sep: 'Modules' },
  { href: '#/memoriz', label: 'MEMORIZ', icon: 'brain', key: 'memoriz' },
  { href: '#/orient', label: 'ORIENT+', icon: 'compass', key: 'orient' },
  { href: '#/histomap', label: 'HISTOMAP', icon: 'map', key: 'histomap' },
  { sep: 'Mon espace' },
  { href: '#/library', label: 'Ma bibliothèque', icon: 'book', key: 'library' },
  { href: '#/progress', label: 'Ma progression', icon: 'chart', key: 'progress' },
  { href: '#/settings', label: 'Paramètres', icon: 'settings', key: 'settings' },
];
// routes : motif → [clé de nav, module, fonction]
const ROUTES = [
  [/^\/$/, 'home', './modules/home.js'],
  [/^\/memoriz$/, 'memoriz', './modules/memoriz.js'],
  [/^\/import$/, 'library', './modules/import.js'],
  [/^\/library$/, 'library', './modules/library.js'],
  [/^\/course\/([^/]+)(?:\/(\w+))?$/, 'library', './modules/course.js'],
  [/^\/progress$/, 'progress', './modules/progress.js'],
  [/^\/settings$/, 'settings', './modules/settings.js'],
  [/^\/orient(?:\/.*)?$/, 'orient', './modules/orient.js'],
  [/^\/histomap(?:\/.*)?$/, 'histomap', './modules/histomap.js'],
];

function buildShell() {
  $('#sidebar').append(
    h('a', { class: 'brand', href: '#/' }, h('span', { class: 'logo', html: icon('sparkles') }), h('span', {}, h('b', {}, 'STUDY HUB'), h('small', {}, 'Apprends à ta façon.\nConstruis ton avenir.'.replace('\n', ' ')))),
    h('nav', { class: 'nav' }, NAV.map(n => n.sep ? h('div', { class: 'nav-label' }, n.sep) : h('a', { href: n.href, 'data-key': n.key }, h('span', { html: icon(n.icon) }), n.label))),
    h('div', { class: 'side-foot' }, 'Tes données restent sur cet appareil.'));
  $('#bottomNav').append(...['home', 'memoriz', 'orient', 'histomap', 'library'].map(k => { const n = NAV.find(x => x.key === k); return h('a', { href: n.href, 'data-key': k }, h('span', { html: icon(n.icon) }), n.label.replace('Ma bibliothèque', 'Biblio')); }));
  $('#menuBtn').innerHTML = icon('menu'); $('#searchIco').innerHTML = icon('search');
  $('#menuBtn').onclick = () => document.body.classList.toggle('menu-open');
  $('#scrim').onclick = () => document.body.classList.remove('menu-open');
  $('#themeBtn').onclick = toggleTheme; setThemeIcon();
}
const isDark = () => document.documentElement.dataset.theme === 'dark';
function setThemeIcon() { $('#themeBtn').innerHTML = icon(isDark() ? 'sun' : 'moon'); $('#themeBtn').title = isDark() ? 'Passer en mode clair' : 'Passer en mode sombre'; }
export function applyTheme(mode) {
  localStorage.setItem('sh-theme', mode);
  document.documentElement.dataset.theme = mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light'; setThemeIcon();
}
async function toggleTheme() {
  const mode = isDark() ? 'light' : 'dark'; applyTheme(mode);
  const { db } = await import('./core/db.js'); const s = await getSettings(); await db.kvSet('settings', { ...s, theme: mode });
}

let cleanup = null, token = 0;
async function route() {
  const my = ++token; document.body.classList.remove('menu-open');
  const path = location.hash.replace(/^#/, '') || '/'; const view = $('#view');
  if (cleanup) { try { cleanup(); } catch { } cleanup = null; }
  const r = ROUTES.map(([re, key, mod]) => [path.match(re), key, mod]).find(x => x[0]);
  if (!r) { view.innerHTML = ''; view.append(h('div', { class: 'empty' }, h('h2', {}, 'Page introuvable'), h('p', {}, "Cette adresse n'existe pas."), h('a', { class: 'btn primary', href: '#/' }, 'Retour à l\'accueil'))); return; }
  document.querySelectorAll('[data-key]').forEach(a => a.classList.toggle('active', a.dataset.key === r[1]));
  view.innerHTML = '<div class="center muted" style="padding:60px"><span class="spinner"></span></div>';
  try {
    const mod = await import(r[2]); if (my !== token) return;
    const box = h('div', { class: 'view-in' }); const c = await mod.default(box, r[0].slice(1), path);
    if (my !== token) { c && c(); return; }
    cleanup = c || null; view.innerHTML = ''; view.append(box); window.scrollTo(0, 0);
    document.title = (box.dataset.title ? box.dataset.title + ' — ' : '') + 'STUDY HUB';
  } catch (e) {
    console.error(e); if (my !== token) return; view.innerHTML = '';
    view.append(h('div', { class: 'notice bad' }, h('span', { html: icon('alert') }), h('div', {}, h('b', {}, 'Une erreur est survenue. '), String(e.message || e)), h('a', { class: 'btn sm', href: '#/' }, 'Accueil')));
  }
}

buildShell(); initSearch();
// fournisseurs de recherche des modules actifs
import('./modules/search-providers.js').then(m => m.register()).catch(console.error);
addEventListener('hashchange', route);
addEventListener('unhandledrejection', e => { if (!String(e.reason?.message).includes('ResizeObserver')) toast('Erreur : ' + (e.reason?.message || e.reason), 'err'); });
getSettings().then(s => { if (s.theme && s.theme !== (localStorage.getItem('sh-theme') || 'auto')) applyTheme(s.theme); }).catch(() => { });
route();
if (navigator.storage?.persist) navigator.storage.persist().catch(() => { });
