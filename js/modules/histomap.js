import { h, icon } from '../core/ui.js';
export default async function (root) {
  root.dataset.title = 'HISTOMAP';
  root.append(h('div', { class: 'hero' }, h('h1', {}, 'HISTOMAP'), h('p', {}, "Histoire et géographie interactives : carte du monde, frises, personnages, défis.")),
    h('div', { class: 'card stack', style: { marginTop: '20px' } }, h('div', { class: 'row' }, h('span', { class: 'chip warn' }, 'Étape 5 sur 6'), h('b', {}, 'Ce module n\'est pas encore développé.')),
      h('p', { class: 'muted' }, "Il sera construit après MEMORIZ et ORIENT+ : carte interactive avec couches, frises du programme de 3ᵉ, fiches de personnages, défis et mode exploration."),
      h('a', { class: 'btn primary', href: '#/memoriz', style: { alignSelf: 'flex-start' } }, h('span', { html: icon('brain') }), 'Aller à MEMORIZ')));
}
