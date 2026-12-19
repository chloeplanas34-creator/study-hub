const errs = []; window.addEventListener('error', e => errs.push(e.message)); window.addEventListener('unhandledrejection', e => errs.push('rej ' + (e.reason && e.reason.message || e.reason)));
const log = []; const ok = (c, m) => log.push((c ? 'OK   ' : 'FAIL ') + m);
const go = async h => { location.hash = h; await sleep(400); };
try {
  await go('#/histomap'); await waitFor(() => document.querySelectorAll('.wm-c').length > 100, 20000); ok(true, 'carte chargée : ' + document.querySelectorAll('.wm-c').length + ' pays');
  const sel = document.querySelector('select[aria-label="Aller à un pays"]'); sel.value = '250'; sel.dispatchEvent(new Event('change')); await waitFor(() => /Paris/.test(document.querySelector('#view').innerText), 5000); ok(true, 'pays France / Paris');
  await go('#/histomap/timeline'); await waitFor(() => document.querySelectorAll('.tl-ev').length === 58, 10000); ok(true, 'frise : 58 événements');
  await go('#/histomap/figures/degaulle'); await waitFor(() => /Appel du 18 juin/.test(document.querySelector('#view').innerText), 10000); ok(true, 'fiche personnage');
  await go('#/histomap/event/verdun'); await waitFor(() => document.querySelectorAll('.ev-m').length === 1, 15000); ok(true, 'page événement + carte');
  await go('#/histomap/challenges'); await waitFor(() => [...document.querySelectorAll('.card')].find(c => c.querySelector('h3')?.innerText === 'Capitales'), 10000);
  [...document.querySelectorAll('.card')].find(c => c.querySelector('h3')?.innerText === 'Capitales').querySelector('button.primary').click(); await waitFor(() => document.querySelector('.opt'), 10000); ok(true, 'défi lancé');
  await go('#/'); await waitFor(() => /Découvertes historiques récentes/.test(document.querySelector('#view').innerText), 10000); ok(true, 'accueil');
  await go('#/settings'); await sleep(1500); ok(/serveur|service|IA/i.test(document.querySelector('#view').innerText), 'paramètres : état des services affiché : ' + (document.querySelector('#view').innerText.match(/[^\n]*(non configur|indisponible|serveur)[^\n]*/i) || ['?'])[0].slice(0, 120));
} catch (e) { log.push('FAIL EXCEPTION ' + e.message); }
ok(errs.length === 0, 'aucune erreur JS ' + JSON.stringify(errs));
return log.join('\n') + '\nFAILS=' + log.filter(l => l.startsWith('FAIL')).length;
