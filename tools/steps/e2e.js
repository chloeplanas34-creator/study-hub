const errs = []; window.addEventListener('error', e => errs.push(e.message)); window.addEventListener('unhandledrejection', e => errs.push('rej ' + (e.reason && e.reason.message || e.reason)));
const log = []; const ok = (c, m) => log.push((c ? 'OK   ' : 'FAIL ') + m);
const GO = location.hostname.includes('github.io') ? 2500 : 700; const go = async h => { location.hash = h; await sleep(GO); };
const txt = () => document.querySelector('#view').innerText;
const HIST = `LA PREMIÈRE GUERRE MONDIALE

I. Les causes
Le nationalisme est un sentiment d'attachement exagéré à sa nation.
L'alliance : la Triple-Entente regroupe la France, le Royaume-Uni et la Russie.
En 1914, l'assassinat de l'archiduc François-Ferdinand à Sarajevo déclenche la guerre.

II. Le déroulement
La guerre de tranchées est un type de combat où les soldats s'enterrent pour se protéger.
1916 : bataille de Verdun, l'une des plus longues batailles de la guerre.
En 1917, les États-Unis entrent en guerre aux côtés des Alliés.
Le 11 novembre 1918, l'armistice est signé à Rethondes.

III. Les conséquences
Le traité de Versailles est signé le 28 juin 1919 : il impose de lourdes réparations à l'Allemagne.
Un génocide est la destruction systématique d'un groupe humain. Par exemple, le génocide des Arméniens en 1915.`;

// ---- accueil vide
await go('#/'); ok(txt().includes('Bienvenue'), 'accueil : message de bienvenue (base vide)');
ok(document.querySelectorAll('.nav a').length === 7, 'menu latéral : 7 entrées'); ok(txt().includes('MEMORIZ') && txt().includes('ORIENT+') && txt().includes('HISTOMAP'), 'accueil : 3 modules');
// ---- import par collage
await go('#/import'); await click('Copier-coller du texte'); setVal('textarea', HIST); await click('Continuer');
await waitFor(() => $q('#saveBtn')); ok($q('input[aria-label=Titre]').value === 'LA PREMIÈRE GUERRE MONDIALE', 'import : titre suggéré'); ok($q('select').value === 'Histoire', 'import : matière suggérée = Histoire');
ok(txt().includes('5 définition(s)') && txt().includes('6 date(s)'), 'import : résumé de l\'analyse (5 déf., 6 dates)');
$q('input[placeholder^="ex. Chapitre"]').value = 'Chapitre 1'; await click('#saveBtn');
await waitFor(() => location.hash.startsWith('#/course/'), 5000); await sleep(600); const cid = location.hash.split('/')[2];
ok(txt().includes('LA PREMIÈRE GUERRE MONDIALE') && txt().includes('Chapitre 1'), 'cours enregistré et affiché');
ok(txt().includes('définitions') && txt().includes('Plan détecté'), 'aperçu : statistiques + plan');
// ---- fiche
await go(`#/course/${cid}/fiche`); ok(!!$q('.fiche mark'), 'fiche courte : mots-clés surlignés'); ok(txt().includes('Dates importantes') && txt().includes('Définitions'), 'fiche : dates + définitions');
await click('Complète'); await sleep(400); ok($q('.fiche').innerText.includes('Le cours, partie par partie'), 'fiche complète');
await click('Modifier'); ok($q('.fiche').contentEditable === 'true', 'fiche modifiable'); $q('.fiche h1').textContent = 'TITRE MODIFIÉ'; $q('.fiche').dispatchEvent(new Event('input', { bubbles: true })); await click('Terminer'); await sleep(400);
await go(`#/course/${cid}/overview`); await go(`#/course/${cid}/fiche`); await click('Complète'); await sleep(500); ok($q('.fiche h1').textContent === 'TITRE MODIFIÉ', 'fiche : modification sauvegardée et rechargée');
// ---- flashcards
await go(`#/course/${cid}/cards`); ok(txt().includes('Séance de révision') && /\d+ nouvelles|nouvelles/.test(txt()), 'flashcards : accueil de séance');
await click('Commencer'); await waitFor(() => $q('.fc')); ok(!!$q('.fc .front') && !$q('.grade').hidden === false, 'carte question affichée, notes cachées');
let n = 0; while ($q('.fc')) { $q('.fc').click(); await sleep(150); ok(n > 0 || !$q('.grade').hidden, 'carte retournée → boutons de note'); const btns = [...document.querySelectorAll('.grade button')]; btns[n % 2 ? 2 : 1].click(); await sleep(150); n++; if (n > 40) break; }
ok(n >= 10, `séance de ${n} cartes terminée`); ok(txt().includes('Séance terminée') && txt().includes('Pause conseillée'), 'fin de séance + conseil de pause');
await click('Terminer'); await sleep(300); ok(txt().includes('maîtrisées') && txt().includes('fragiles'), 'retour accueil cartes avec compteurs');
// ---- quiz
await go(`#/course/${cid}/quiz`); await click('Lancer le quiz'); await waitFor(() => $q('.opt, input[aria-label="Ta réponse"], textarea, select, .order-item'));
let q = 0; while (q < 12 && !txt().includes('Voir le résultat') ? true : q < 12) {
  if (txt().match(/\d+ \/ \d+\s*$/m) === null && txt().includes('/') === false) break;
  const opts = [...document.querySelectorAll('.opt')];
  if (opts.length) opts[0].click();
  else if ($q('input[aria-label="Ta réponse"]')) { setVal('input[aria-label="Ta réponse"]', 'zzz'); await click('Valider'); }
  else if ($q('textarea')) { await click('Voir la réponse du cours'); await sleep(150); [...document.querySelectorAll('button')].find(b => b.textContent === 'Je savais').click(); }
  else if ($q('select')) { const sels = [...document.querySelectorAll('.card select')]; sels.forEach(s => { s.value = s.options[1].value; }); await click('Valider'); }
  else if ($q('.order-item')) { await click('Valider'); }
  await sleep(250); q++;
  const nxt = [...document.querySelectorAll('button')].find(b => /Question suivante|Voir le résultat/.test(b.textContent)); if (nxt) { const last = nxt.textContent.includes('résultat'); nxt.click(); await sleep(250); if (last) break; }
  if (txt().includes('À revoir') || $q('.card.center h2')) break;
}
await waitFor(() => /\d+ \/ \d+/.test($q('.card.center h2')?.textContent || ''), 4000); ok(/^\d+ \/ \d+$/.test($q('.card.center h2').textContent.trim()), 'quiz : écran de résultat ' + $q('.card.center h2').textContent.trim());
ok(txt().includes('Nouveau quiz'), 'quiz : bouton rejouer');
// ---- visuels
await go(`#/course/${cid}/visuals`); const types = ['Carte mentale', 'Schéma explicatif', 'Frise chronologique', 'Bande dessinée', 'Fiche visuelle', 'Comparaison', 'Illustration'];
for (const t of types) { await click(t); await click('Générer le visuel'); await sleep(300); const svg = $q('.vis-stage svg'); ok(!!svg && svg.getBoundingClientRect().height > 100 && !$q('.vis-stage').hidden, 'visuel « ' + t + ' » généré (' + (svg ? Math.round(svg.getBoundingClientRect().height) + 'px' : '–') + ')'); }
$q('select').value = 'comic'; $q('select').dispatchEvent(new Event('change', { bubbles: true }));
await click('Frise chronologique'); await click('Générer le visuel'); await click('Enregistrer'); await sleep(400); ok(document.querySelectorAll('.card.flat .vis-stage').length >= 1, 'visuel enregistré dans « Mes visuels »');
await click('Vérifier / corriger les textes'); await sleep(300); const f1 = document.querySelector('.modal input'); f1.value = 'Titre corrigé à la main'; await click('Appliquer'); await sleep(300); ok($q('.vis-stage').innerText.includes('Titre corrigé à la main') || $q('.vis-stage svg').textContent.includes('Titre corrigé à la main'), 'correction des textes du visuel appliquée');
ok(txt().includes('non configurée'), 'visuels : message clair « images IA non configurées »');
// ---- bibliothèque / progression / paramètres
await go('#/library'); ok(txt().includes('LA PREMIÈRE GUERRE MONDIALE') && /\d+ cartes/.test(txt()), 'bibliothèque : cours + compteur de cartes');
await go('#/progress'); ok(txt().includes('cours importés') && /1\s*\n?\s*cours importés/.test(txt()), 'progression : 1 cours importé'); ok(!txt().includes('NaN') && !txt().includes('undefined'), 'progression : pas de NaN/undefined');
await go('#/settings'); setVal('input[aria-label=Prénom]', 'Léa'); await click('Enregistrer'); await sleep(300);
// ---- thème + recherche + accueil personnalisé
const before = document.documentElement.dataset.theme; $q('#themeBtn').click(); await sleep(400); ok(document.documentElement.dataset.theme !== before, 'bascule clair/sombre');
setVal('#globalSearch', 'tranchées'); await sleep(600); ok(!$q('#searchResults').hidden && $q('#searchResults').innerText.includes('LA PREMIÈRE'), 'recherche globale : trouve le cours');
await go('#/'); ok(txt().includes('Léa'), 'accueil personnalisé (prénom)'); ok(/carte\(s\) à réviser|Aucune révision|à réviser/.test(txt()), 'accueil : section révisions'); ok(txt().includes('Activités récentes') && txt().includes('Quiz'), 'accueil : activités récentes (quiz)');
await go('#/orient'); ok(txt().includes('Infirmier'), 'ORIENT+ : catalogue affiché'); await go('#/histomap'); await sleep(1500); ok(document.querySelectorAll('.wm-c').length > 100, 'HISTOMAP : carte affichée'); await go('#/nimporte'); ok(txt().includes('Page introuvable'), 'route inconnue → page 404 propre');
return log.join('\n') + '\nERREURS JS: ' + JSON.stringify(errs) + '\nFAILS=' + log.filter(l => l.startsWith('FAIL')).length;
