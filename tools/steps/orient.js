const errs = []; window.addEventListener('error', e => errs.push(e.message)); window.addEventListener('unhandledrejection', e => errs.push('rej ' + (e.reason && e.reason.message || e.reason)));
const log = []; const ok = (c, m) => log.push((c ? 'OK   ' : 'FAIL ') + m);
const go = async h => { location.hash = h; await sleep(900); };
const txt = () => document.querySelector('#view').innerText;
const cards = () => [...document.querySelectorAll('#view .grid.g3 > .card')];

await go('#/orient');
ok(document.querySelector('.hero h1')?.innerText === 'ORIENT+', 'page ORIENT+ affichée');
const total = cards().length; ok(total >= 60, 'catalogue : ' + total + ' métiers');
ok(document.querySelectorAll('[aria-label="Familles de métiers"] button').length === 14, '13 familles + « Toutes »');
setVal('#view input[type=search]', 'infirm'); await sleep(300);
ok(cards().length >= 1 && cards().length < 5 && /Infirmier/.test(txt()), 'recherche « infirm » : ' + cards().length + ' résultat(s)');
setVal('#view input[type=search]', 'zzzzqq'); await sleep(300);
ok(/Aucun métier ne correspond/.test(txt()), 'recherche vide : message clair');
setVal('#view input[type=search]', ''); await sleep(300);
[...document.querySelectorAll('[aria-label="Familles de métiers"] button')].find(b => /Numérique/.test(b.innerText)).click(); await sleep(300);
const num = cards().length; ok(num >= 5 && num < total, 'filtre Numérique : ' + num);
const sel = document.querySelector('select[aria-label="Niveau d\'études"]'); sel.value = '3'; sel.dispatchEvent(new Event('change')); await sleep(300);
ok(/Aucun métier/.test(txt()) || cards().every(c => /CAP/.test(c.innerText)), 'filtre niveau cohérent');
sel.value = ''; sel.dispatchEvent(new Event('change'));
[...document.querySelectorAll('[aria-label="Familles de métiers"] button')][0].click(); await sleep(300);

// fiche métier + favori + comparateur
await go('#/orient/job/infirmier');
ok(/Infirmier/.test(txt()) && /Comment y accéder/.test(txt()) && /IFSI/.test(txt()), 'fiche métier complète');
ok(document.querySelector('a[href*="onisep.fr/recherche"]'), 'lien ONISEP présent');
await click('Ajouter aux favoris'); await sleep(500);
ok(/Dans mes favoris/.test(txt()), 'favori ajouté');
await click('Ajouter au comparateur'); await sleep(400);
await go('#/orient/job/dev'); await click('Ajouter au comparateur'); await sleep(400);
await go('#/orient/favs');
ok(/Mes métiers favoris/.test(txt()) && /Infirmier/.test(txt()), 'page favoris liste le métier');
ok(document.querySelector('table.cmp') && /Comparateur \(2\/3\)/.test(txt()), 'comparateur à 2 métiers');
ok(/Développeur/.test(document.querySelector('table.cmp').innerText) && /Infirmier/.test(document.querySelector('table.cmp').innerText), 'tableau de comparaison');
await go('#/'); ok(/Infirmier/.test(txt()), 'accueil : métier favori affiché');

// questionnaire
await go('#/orient/quiz');
ok(document.querySelectorAll('fieldset').length === 24, '24 questions');
ok(document.querySelector('button.primary[disabled]'), 'bouton résultat désactivé tant que tout n\'est pas répondu');
// profil « informatique » : 3 pour les questions numériques, 0 sinon
const fs = [...document.querySelectorAll('fieldset')];
fs.forEach((f, i) => { const v = (i === 2 || i === 18) ? 3 : 0; const r = f.querySelector(`input[value="${v}"]`); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
await sleep(200);
ok(!document.querySelector('button.primary[disabled]'), 'bouton résultat activé');
await click('Voir mon résultat'); await sleep(800);
ok(/Tes centres d'intérêt/.test(txt()), 'résultat affiché');
ok(document.querySelector('.card .progress')?.closest('div').parentElement.innerText.split('\n')[0].includes('Numérique'), 'famille n°1 = Numérique pour ce profil');
const jobsLinks = [...document.querySelectorAll('a[href^="#/orient/job/"]')]; ok(jobsLinks.length >= 3, 'métiers suggérés : ' + jobsLinks.length);
await go('#/orient/quiz'); ok(/Résultat du/.test(txt()), 'résultat conservé à la réouverture');

// parcours
await go('#/orient/after');
ok(document.querySelectorAll('#view .grid.g2 > .card').length === 6, '6 parcours');
ok(/calendrier type/i.test(txt()) && /Psy-EN/.test(txt()), 'calendrier et conseils');

// recherche globale
setVal('#globalSearch', 'cuisin'); await sleep(900);
ok(/Métiers/i.test(document.querySelector('#searchResults').innerText) && /Cuisinier/.test(document.querySelector('#searchResults').innerText), 'recherche globale trouve les métiers');
await go('#/orient/job/inexistant'); ok(/Métier introuvable/.test(txt()), 'métier inconnu : message');
ok(errs.length === 0, 'aucune erreur JS ' + JSON.stringify(errs));
return log.join('\n') + '\nFAILS=' + log.filter(l => l.startsWith('FAIL')).length;
