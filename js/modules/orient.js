import { h, icon } from '../core/ui.js';
export default async function (root) {
  root.dataset.title = 'ORIENT+';
  root.append(h('div', { class: 'hero' }, h('h1', {}, 'ORIENT+'), h('p', {}, 'Découvrir les métiers et préparer son orientation après la 3ᵉ.')),
    h('div', { class: 'card stack', style: { marginTop: '20px' } }, h('div', { class: 'row' }, h('span', { class: 'chip warn' }, 'Étape 4 sur 6'), h('b', {}, 'Ce module n\'est pas encore développé.')),
      h('p', { class: 'muted' }, "Il sera construit après validation de MEMORIZ : catalogue de métiers sourcé (ONISEP), questionnaire d'intérêts, parcours après la 3ᵉ, fiches, favoris et comparateur."),
      h('a', { class: 'btn primary', href: '#/memoriz', style: { alignSelf: 'flex-start' } }, h('span', { html: icon('brain') }), 'Aller à MEMORIZ')));
}
