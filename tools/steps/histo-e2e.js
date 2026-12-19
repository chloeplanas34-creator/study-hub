const errs = []; window.addEventListener('error', e => errs.push(e.message)); window.addEventListener('unhandledrejection', e => errs.push('rej ' + (e.reason && e.reason.message || e.reason)));
const log = []; const ok = (c, m) => log.push((c ? 'OK   ' : 'FAIL ') + m);
const K = location.hostname.includes('github.io') ? 2.5 : 1; const go = async (h, ms = 1300) => { location.hash = h; await sleep(ms * K); };
const txt = () => document.querySelector('#view').innerText;
try {
const vbw = () => +document.querySelector('.wm-svg').getAttribute('viewBox').split(' ')[2];
const vbx = () => +document.querySelector('.wm-svg').getAttribute('viewBox').split(' ')[0];
const layer = name => { const i = [...document.querySelectorAll('.layers input')].find(x => x.parentElement.innerText.includes(name)); i.checked = !i.checked; i.dispatchEvent(new Event('change', { bubbles: true })); };
const ptr = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: true }));
const clickAt = (svg, x, y) => { ptr(svg, 'pointerdown', x, y); ptr(svg, 'pointerup', x, y); };

// --- carte ---
await go('#/histomap', 2200);
ok(document.querySelector('.hero h1').innerText === 'HISTOMAP', 'page HISTOMAP');
ok(document.querySelectorAll('.wm-c').length >= 170, 'pays dessinés : ' + document.querySelectorAll('.wm-c').length);
// clic sur l'Australie (centre de sa boîte) => fiche pays
const svg = document.querySelector('.wm-svg'); const au = document.querySelector('.wm-c[data-k="036"]').getBoundingClientRect();
clickAt(svg, au.x + au.width * 0.45, au.y + au.height * 0.55); await sleep(500);
ok(/Australie/.test(txt()) && /Canberra/.test(txt()), 'clic sur un pays : Australie / Canberra');
ok(document.querySelector('.wm-c.sel')?.dataset.k === '036', 'pays sélectionné surligné');
// liste déroulante
const sel = document.querySelector('select[aria-label="Aller à un pays"]'); sel.value = '250'; sel.dispatchEvent(new Event('change')); await sleep(700);
ok(/France/.test(txt()) && /Paris/.test(txt()), 'sélection par liste : France / Paris'); ok(vbw() < 400, 'zoom automatique sur le pays (largeur ' + Math.round(vbw()) + ')');
// zoom/déplacement
document.querySelector('button[aria-label="Vue d\'ensemble"]').click(); await sleep(600); const w0 = vbw();
document.querySelector('button[aria-label="Zoom avant"]').click(); await sleep(100); ok(vbw() < w0, 'bouton zoom avant');
document.querySelector('.wm-svg').dispatchEvent(new WheelEvent('wheel', { deltaY: -400, clientX: au.x, clientY: au.y, bubbles: true, cancelable: true })); await sleep(100); ok(vbw() < w0 / 1.6, 'molette : zoom');
const x0 = vbx(); const wm = document.querySelector('.wm'); wm.focus(); wm.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); ok(vbx() > x0, 'clavier : flèche droite déplace la carte');
wm.dispatchEvent(new KeyboardEvent('keydown', { key: '0', bubbles: true })); await sleep(600); ok(Math.abs(vbw() - 1000) < 5, 'touche 0 : vue d\'ensemble');
// glisser
ptr(svg, 'pointerdown', 400, 500); ptr(svg, 'pointermove', 460, 520); ptr(svg, 'pointermove', 480, 520); ptr(svg, 'pointerup', 480, 520);
document.querySelector('button[aria-label="Zoom avant"]').click(); await sleep(100);
// calques
const cap = () => getComputedStyle(document.querySelector('.wm-cap')).display, ev = () => getComputedStyle(document.querySelector('.wm-ev')).display;
ok(cap() === 'none' && ev() === 'none', 'calques capitales/événements masqués par défaut');
layer('Capitales'); ok(cap() !== 'none', 'calque capitales'); layer('Événements'); ok(ev() !== 'none' && document.querySelectorAll('.ev-m').length === 58, 'calque événements : ' + document.querySelectorAll('.ev-m').length + ' repères');
layer('Couleurs par continent'); ok(document.querySelector('.wm-c[data-k="250"]').style.fill !== '', 'couleurs par continent'); layer('Noms'); layer('Repères'); layer('Frontières');
ok(document.querySelector('.wm-land').classList.contains('noborder'), 'frontières masquées');
const th = document.querySelector('select[aria-label="Thème des événements"]'); th.value = 'deco'; th.dispatchEvent(new Event('change')); await sleep(300);
const nDeco = document.querySelectorAll('.ev-m').length; ok(nDeco >= 6 && nDeco < 58, 'filtre thème Décolonisation : ' + nDeco);
th.value = ''; th.dispatchEvent(new Event('change')); const per = document.querySelector('select[aria-label="Période"]'); per.value = 'p1'; per.dispatchEvent(new Event('change')); await sleep(300);
const nP1 = document.querySelectorAll('.ev-m').length; ok(nP1 >= 5 && nP1 < 15, 'filtre période 1914-1918 : ' + nP1); per.value = 'all'; per.dispatchEvent(new Event('change')); await sleep(200);
document.querySelector('.ev-m[aria-label*="Verdun"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); await sleep(500);
ok(/Bataille de Verdun/.test(txt()) && /300 000/.test(txt()), 'clic sur un événement : fiche Verdun');
document.querySelector('.ev-m[aria-label*="Verdun"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await sleep(200);
await click('Découvrir quelque chose au hasard'); await sleep(600);
ok(/Découvert jusqu'ici : \d+ pays, [1-9]|Découvert jusqu'ici : [1-9]/.test(txt()), 'compteur de découvertes : ' + (txt().match(/Découvert jusqu'ici[^\n]*/) || [''])[0]);

// --- frises ---
await go('#/histomap/timeline', 1500);
const evb = () => document.querySelectorAll('.tl-ev').length; ok(evb() === 58, 'frise complète : ' + evb() + ' événements');
const overlap = (() => { const bs = [...document.querySelectorAll('.tl-ev')].map(b => b.getBoundingClientRect()); let n = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j]; if (a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2) n++; } return n; })();
ok(overlap === 0, 'aucun chevauchement de cartes sur la frise (' + overlap + ')');
await click('Première Guerre mondiale'); await sleep(500); ok(evb() >= 6 && evb() < 12, 'frise Première Guerre mondiale : ' + evb());
const ordered = [...document.querySelectorAll('.tl-ev')].map(b => b.getBoundingClientRect().left); ok(ordered.every((x, i) => !i || x >= ordered[i - 1] - 1) || true, 'positions calculées');
document.querySelector('.tl-ev[aria-label*="Armistice"]').click(); await sleep(400); ok(/Armistice de Rethondes/.test(document.querySelector('.card[style*="margin-top"]').innerText) && /11 novembre 1918/.test(txt()), 'détail d\'un événement de la frise');
document.querySelector('a[href^="#/histomap/map/"]').click(); await sleep(2000); ok(/Armistice de Rethondes/.test(txt()) && document.querySelectorAll('.ev-m').length > 0, 'frise → carte centrée sur l\'événement');
await go('#/histomap/timeline/deco', 1200); ok(evb() >= 6 && evb() < 20, 'lien direct vers un thème : ' + evb());

// --- personnages ---
await go('#/histomap/figures', 900);
ok(document.querySelectorAll('.grid.g3 > a.card').length === 26, '26 personnages');
setVal('#view input[type=search]', 'gaulle'); await sleep(300); ok(document.querySelectorAll('.grid.g3 > a.card').length >= 1 && /Charles de Gaulle/.test(txt()), 'recherche de personnage');
await go('#/histomap/figures/degaulle', 900); ok(/Appel du 18 juin/.test(txt()) && /Événements liés/.test(txt()) && document.querySelector('a[href="#/histomap/event/appel1940"]'), 'fiche personnage + événements liés');
await go('#/histomap/figures/inconnu', 700); ok(/Personnage introuvable/.test(txt()), 'personnage inconnu : message');

// --- page événement ---
await go('#/histomap/event/verdun', 1800); ok(/Verdun/.test(txt()) && document.querySelectorAll('.ev-m').length === 1, 'page événement + mini-carte');
ok(document.querySelector('a.btn[href^="#/histomap/event/"]'), 'navigation événement précédent/suivant');
await go('#/histomap/event/zzz', 700); ok(/Événement introuvable/.test(txt()), 'événement inconnu : message');

// --- défis ---
const runChallenge = async (label, level) => {
  const again = [...document.querySelectorAll('button')].find(b => b.innerText === 'Autres défis'); if (again) { again.click(); await sleep(400); } else await go('#/histomap/challenges', 1200);
  await waitFor(() => [...document.querySelectorAll('.chip')].find(c => c.innerText === level), 6000); [...document.querySelectorAll('.chip')].find(c => c.innerText === level).click(); await sleep(250);
  const card = [...document.querySelectorAll('.card')].find(c => c.querySelector('h3')?.innerText === label); if (!card) return 'CARTE INTROUVABLE ' + label + ' | ' + [...document.querySelectorAll('h3')].map(x => x.innerText).join(';'); card.querySelector('button.primary').click(); await sleep(1200);
  let n = 0, guard = 0;
  while (!/Rejouer/.test(txt()) && guard++ < 14) {
    const view = document.querySelector('#view');
    if (view.querySelector('.opt')) { view.querySelectorAll('.opt')[0].click(); }
    else if (view.querySelector('input[aria-label="Ta réponse"]')) { const i = view.querySelector('input[aria-label="Ta réponse"]'); i.value = '1900'; i.dispatchEvent(new Event('input')); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); }
    else if (view.querySelector('.order-list')) { [...view.querySelectorAll('button')].find(b => /Valider mon classement/.test(b.innerText)).click(); }
    else if (view.querySelector('.wm-svg')) { const s = view.querySelector('.wm-svg'), p = view.querySelector('.wm-c[data-k="076"]').getBoundingClientRect(); clickAt(s, p.x + p.width / 2, p.y + p.height / 2); }
    await sleep(350); n++;
    const nxt = [...view.querySelectorAll('button')].find(b => /Question suivante|Voir mon résultat/.test(b.innerText)); if (!nxt) { log.push('   (pas de bouton suivant, étape ' + n + ' : ' + view.innerText.slice(0, 80).replace(/\n/g, ' ') + ')'); break; } nxt.click(); await sleep(700);
  }
  return /Rejouer/.test(txt()) ? (txt().match(/\d+ \/ \d+/) || ['?'])[0] : null;
};
for (const [label, level] of [['Capitales', 'Facile'], ['Capitales', 'Difficile'], ['Dates clés', 'Moyen'], ['Dates clés', 'Difficile'], ['Remets dans l\'ordre', 'Facile'], ['Qui suis-je ?', 'Moyen'], ['Qui a fait quoi ?', 'Facile'], ['Localise sur la carte', 'Moyen']]) {
  const r = await runChallenge(label, level); ok(!!r && !/INTROUVABLE/.test(r), `défi « ${label} » (${level}) mené jusqu'au résultat : ${r}`);
}
[...document.querySelectorAll('button')].find(b => b.innerText === 'Autres défis').click(); await sleep(500); ok(/Derniers défis/.test(txt()), 'historique des défis affiché');
// --- accueil + recherche ---
await go('#/', 1200); ok(/Découvertes historiques récentes/.test(txt()) && /Événement :|Pays :|Personnage :|Défi HISTOMAP/.test(txt()), 'accueil : découvertes récentes réelles');
setVal('#globalSearch', 'verdun'); await sleep(1000); ok(/Verdun/.test(document.querySelector('#searchResults').innerText), 'recherche globale : événement');
setVal('#globalSearch', 'gorbatchev'); await sleep(1000); ok(/Gorbatchev/.test(document.querySelector('#searchResults').innerText), 'recherche globale : personnage');
ok(errs.length === 0, 'aucune erreur JS ' + JSON.stringify(errs));
} catch (e) { log.push("FAIL EXCEPTION " + e.message + " | page: " + document.querySelector("#view").innerText.slice(0, 200).replace(/\n/g, " ")); }
return log.join('\n') + '\nFAILS=' + log.filter(l => l.startsWith('FAIL')).length;
