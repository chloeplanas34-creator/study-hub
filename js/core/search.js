// Recherche globale : chaque module enregistre un « fournisseur » de résultats.
import { h, esc, icon, $ } from './ui.js';
import { normalize } from '../logic/analyze.js';

const providers = [];
export const registerSearch = fn => providers.push(fn);

export function initSearch() {
  const input = $('#globalSearch'), box = $('#searchResults'); let timer;
  const hide = () => { box.hidden = true; };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 150); });
  input.addEventListener('keydown', e => { if (e.key === 'Escape') { hide(); input.blur(); } if (e.key === 'ArrowDown') { box.querySelector('a')?.focus(); e.preventDefault(); } });
  box.addEventListener('keydown', e => { const items = [...box.querySelectorAll('a')], i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { items[i + 1]?.focus(); e.preventDefault(); } if (e.key === 'ArrowUp') { (items[i - 1] || input).focus(); e.preventDefault(); } if (e.key === 'Escape') { hide(); input.focus(); } });
  document.addEventListener('click', e => { if (!e.target.closest('.search')) hide(); });
  box.addEventListener('click', () => { hide(); input.value = ''; });
  addEventListener('keydown', e => { if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { e.preventDefault(); input.focus(); } });
  async function run() {
    const q = normalize(input.value.trim()); if (q.length < 2) return hide();
    const groups = {}; for (const p of providers) { try { for (const r of await p(q)) (groups[r.group] ||= []).push(r); } catch { /* un fournisseur en panne ne bloque pas les autres */ } }
    box.innerHTML = ''; const keys = Object.keys(groups);
    if (!keys.length) box.append(h('div', { class: 'muted small', style: { padding: '12px' } }, 'Aucun résultat pour « ' + input.value + ' ».'));
    keys.forEach(g => { box.append(h('div', { class: 'grp' }, g)); groups[g].slice(0, 6).forEach(r => box.append(h('a', { href: r.href }, h('span', { html: icon(r.icon || 'file') }), h('span', {}, r.title), r.hint ? h('small', {}, r.hint) : null))); });
    box.hidden = false;
  }
}
