// Génération des fiches de révision (HTML éditable). Contenu = phrases du cours uniquement.
import { esc } from '../core/ui.js';
import { rankSentences, shorten } from './analyze.js';

function highlight(text, kws) {
  let html = esc(text);
  [...kws].sort((a, b) => b.length - a.length).slice(0, 8).forEach(k => {
    const re = new RegExp(`(^|[^\\p{L}&;])(${esc(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![\\p{L}])`, 'giu');
    html = html.replace(re, (m, a, b) => `${a}<mark>${b}</mark>`);
  });
  return html;
}

export function generateFiche(course, { mode = 'short', parts = {} } = {}) {
  const p = { defs: true, dates: true, formulas: true, examples: true, ...parts };
  const k = course.knowledge, kws = course.keywords?.length ? course.keywords : k.keywords;
  let out = `<h1>${esc(course.title)}</h1><p class="muted">${esc(course.subject || '')}${course.chapter ? ' · ' + esc(course.chapter) : ''}${mode === 'short' ? ' · Fiche courte' : ' · Fiche complète'}</p>`;
  if (kws.length) out += `<p>${kws.slice(0, 8).map(w => `<span class="chip p kw">${esc(w)}</span>`).join('')}</p>`;

  if (mode === 'full' && k.sections.some(s => s.sentences.length)) {
    out += `<h2>Le cours, partie par partie</h2>`;
    k.sections.forEach(s => {
      if (s.heading) out += `<h3>${esc(s.heading)}</h3>`;
      if (s.sentences.length) out += `<ul>${s.sentences.map(x => `<li>${highlight(x, kws)}</li>`).join('')}</ul>`;
    });
  } else {
    const top = rankSentences(k.sentences, kws, k.definitions, k.events).slice(0, 6).sort((a, b) => a.i - b.i);
    if (top.length) out += `<h2>L'essentiel à retenir</h2><ul>${top.map(t => `<li>${highlight(shorten(t.s, 260), kws)}</li>`).join('')}</ul>`;
  }
  if (p.defs && k.definitions.length) out += `<h2>Définitions</h2>` + k.definitions.map(d => `<div class="box"><b class="hl">${esc(d.term)}</b> — ${esc(mode === 'short' ? shorten(d.body.replace(/^(?:est|sont)\s+/i, ''), 200) : d.body.replace(/^(?:est|sont)\s+/i, ''))}</div>`).join('');
  if (p.dates && k.events.length) out += `<h2>Dates importantes</h2><table><tbody>${k.events.map(e => `<tr><th style="width:9em">${esc(e.date)}</th><td>${esc(mode === 'short' ? shorten(e.label, 160) : e.label)}</td></tr>`).join('')}</tbody></table>`;
  if (p.formulas && k.formulas.length) out += `<h2>Formules</h2>` + k.formulas.map(f => `<div>${f.name ? `<small>${esc(f.name)}</small>` : ''}<div class="formula">${esc(f.expr)}</div></div>`).join('');
  if (p.examples && k.examples.length) out += `<h2>Exemples</h2><ul>${k.examples.slice(0, mode === 'short' ? 3 : 8).map(e => `<li>${highlight(e, kws)}</li>`).join('')}</ul>`;
  if (!k.sentences.length) out += `<p class="muted">Le cours ne contient pas assez de texte pour générer une fiche.</p>`;
  return out;
}
