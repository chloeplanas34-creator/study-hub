const ok = (c, m) => log.push((c ? 'OK   ' : 'FAIL ') + m); const log = [];
await sleep(1200); const txt = () => document.querySelector('#view').innerText;
ok(document.querySelector('.hero h1').innerText.includes('Léa'), 'après rechargement : prénom conservé');
ok(localStorage.getItem('sh-theme') === 'dark' || localStorage.getItem('sh-theme') === 'light', 'après rechargement : thème conservé (' + localStorage.getItem('sh-theme') + ')');
location.hash = '#/library'; await sleep(800); ok(txt().includes('LA PREMIÈRE GUERRE MONDIALE'), 'après rechargement : cours conservé');
const c = document.querySelector('a[href^="#/course/"]').getAttribute('href'); location.hash = c + '/cards'; await sleep(800); ok(/[1-9]\d* maîtrisées|fragiles/.test(txt()) && !/^0\s*\n?\s*à réviser/.test(txt()), 'après rechargement : historique des cartes conservé');
location.hash = c + '/visuals'; await sleep(900); ok(document.querySelectorAll('.card.flat .vis-stage svg').length >= 1, 'après rechargement : visuel enregistré conservé');
location.hash = '#/progress'; await sleep(800); ok(/[1-9]\d*\s*\n?\s*quiz|moyenne aux quiz \([1-9]/.test(txt()), 'après rechargement : résultats de quiz conservés');
return log.join('\n') + '\nFAILS=' + log.filter(l => l.startsWith('FAIL')).length;
