# STUDY HUB — Apprends à ta façon. Construis ton avenir.

Application web éducative (collège / 3ᵉ) : **MEMORIZ** (mémoriser ses cours), **ORIENT+** (métiers, orientation), **HISTOMAP** (histoire-géo interactive).

## État d'avancement (développement par étapes)

| Étape | Contenu | État |
|---|---|---|
| 1 | Architecture, design clair/sombre, navigation responsive, accueil, recherche globale, paramètres, sauvegarde | ✅ terminée et testée |
| 2 | **MEMORIZ** : import (PDF, photo/OCR, texte), fiches, flashcards + répétition espacée, quiz (6 formats), visuels (7 types × 6 styles), progression | ✅ terminée et testée |
| 3 | Professeur Pixel (3D, conversation IA, bilan, voix) | ⏳ à faire |
| 4 | **ORIENT+** : 83 métiers (13 familles), questionnaire d’intérêts, parcours après la 3ᵉ, fiches, favoris, comparateur | ✅ terminée et testée |
| 5 | **HISTOMAP** : carte du monde interactive (176 pays), 58 événements, frises, 26 personnages, 6 types de défis, exploration libre | ✅ terminée et testée |
| 6 | Tests finaux, responsive, performances | ⏳ à faire |

## Version en ligne (GitHub Pages)

Le site est publié sur <https://chloeplanas34-creator.github.io/study-hub/>. C'est un hébergement **statique** : tout fonctionne (MEMORIZ sans IA, ORIENT+, HISTOMAP, données enregistrées dans le navigateur de chaque visiteur) **sauf** ce qui exige le serveur et des clés secrètes (illustrations par IA, futur Professeur Pixel). L'application l'indique clairement et ne simule jamais une IA.

## ORIENT+ et HISTOMAP : sources et limites

* **ORIENT+** : fiches rédigées à partir de connaissances générales sur le système éducatif français (niveaux de qualification, diplômes types). Chaque fiche renvoie vers la recherche de l'**ONISEP**, source officielle à consulter pour les formations, durées et conditions d'accès à jour. Aucun salaire ni débouché n'est annoncé ; le questionnaire donne des pistes de réflexion, pas un résultat scientifique.
* **HISTOMAP** : fond de carte Natural Earth 110m (domaine public, via `world-atlas`), frontières **actuelles** ; les très petits États n'y figurent pas. Événements et personnages couvrent le programme d'histoire de 3ᵉ (1914 à 2002) : ce sont des résumés à recouper avec le manuel. Les capitales à statut contesté ou à double siège ne sont pas posées en question de défi.

## Démarrer

Aucune installation (ni Node, ni Python) : un petit serveur PowerShell sert l'application.

```
server\start.cmd
```
ou : `powershell -ExecutionPolicy Bypass -File server\server.ps1` puis ouvrir <http://localhost:8080/>.

> Ouvrir `index.html` directement (double-clic) ne marche pas : les modules ES exigent un serveur HTTP.

## Services externes (facultatifs pour MEMORIZ)

Copier `.env.example` en `.env` puis renseigner :

| Service | Variable | Sert à |
|---|---|---|
| IA de conversation | `ANTHROPIC_API_KEY` | Professeur Pixel (étape 3) |
| Images IA | `IMAGE_API_KEY` (+ `IMAGE_API_URL`, `IMAGE_MODEL`) | bouton « Illustration IA » (service compatible API OpenAI `images/generations`) |

Les clés ne sont lues que par `server/server.ps1` (relues à chaque appel, pas besoin de relancer). Le navigateur n'y a jamais accès ; `.env` et `server/` sont refusés par le serveur de fichiers et ignorés par git. L'état des services s'affiche dans **Paramètres**.

## Ce qui fonctionne sans aucune API

* **Import** : PDF numérique (pdf.js embarqué), PDF scanné / photo (OCR Tesseract.js chargé depuis un CDN au premier usage → Internet requis), `.txt .md .html .rtf`. `.docx` est refusé avec un message clair. Le texte extrait est toujours relu/éditable avant enregistrement.
* **Analyse locale** (sans IA) : plan, définitions (« Terme : … », « Le X est … »), dates, formules, exemples, mots-clés, matière suggérée. Tout ce que l'appli produit est tiré des phrases du cours.
* **Fiches** courtes/complètes, modifiables (sauvegarde auto), imprimables.
* **Flashcards** : 3 niveaux, répétition espacée (variante SM-2), historique, limite quotidienne et conseils de pause.
* **Quiz** : QCM, vrai/faux, réponse courte, réflexion (auto-évaluation), association, remise en ordre ; correction immédiate ou finale ; les questions les moins vues passent en premier.
* **Visuels** : carte mentale, schéma, frise, BD, fiche visuelle, comparaison, illustration — 6 styles, détail et quantité réglables, **textes en vrai texte SVG, vérifiables et corrigeables**, export SVG/PNG, impression.
* **Progression** : chiffres réels uniquement.

Limites honnêtes : sans IA, l'analyse repose sur des règles (une définition écrite sous une forme inhabituelle peut ne pas être détectée) ; le mode « Illustration » local dessine un pictogramme du domaine, pas un dessin de la notion ; la génération d'image par IA est codée mais **non testée faute de clé**.

## Tests

Serveur lancé, puis (Edge requis) :

```
powershell -File tools\cdp.ps1 -Url http://localhost:8080/tools/logic-test.html -Script tools\steps\logic.js -Fresh -Profile logic
powershell -File tools\cdp.ps1 -Url http://localhost:8080/ -Script tools\steps\e2e.js -Fresh -Profile e2e -TimeoutSec 120
powershell -File tools\cdp.ps1 -Url http://localhost:8080/ -Script tools\steps\persist.js -Profile e2e     # après e2e
```
`cdp.ps1` pilote Edge headless via DevTools (clics, captures `-Shot x.png`, `-Mobile`).

## Architecture

```
index.html, css/style.css
js/main.js              coque + routeur (hash)
js/config.js            configuration des services (aucun secret)
js/core/                db.js (IndexedDB), ui.js, search.js, courses.js
js/logic/               analyze, flashcards, quiz, fiche, visuals  (logique métier pure)
js/services/            extract.js (PDF/OCR), ai.js (appels au proxy)
js/modules/             écrans : home, memoriz, library, import, course (+ tabs/), progress, settings, orient, histomap
js/components/          worldmap.js (carte SVG : zoom, déplacement, calques)
js/data/                orient-data, histo-data, countries (jeux de données)
data/                   world-110m.json (fond de carte)
server/server.ps1       fichiers statiques + proxy /api/* (clés dans .env)
vendor/                 pdf.js
```
Données : IndexedDB locale (sauvegarde/restauration JSON dans Paramètres).

Tests ORIENT+ / HISTOMAP :
```
powershell -File tools\cdp.ps1 -Url http://localhost:8080/ -Script tools\steps\orient.js -Fresh -Profile o
powershell -File tools\cdp.ps1 -Url http://localhost:8080/ -Script tools\steps\histo-logic.js -Fresh -Profile hl
powershell -File tools\cdp.ps1 -Url http://localhost:8080/ -Script tools\steps\histo-e2e.js -Fresh -Profile he -TimeoutSec 400
```
