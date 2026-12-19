// Services IA : le navigateur ne parle qu'au serveur du projet (/api/*). Les clés restent dans .env côté serveur.
// Jamais de réponse simulée : si le service n'est pas configuré, on le dit.
import { CONFIG } from '../config.js';

let cached;
export async function aiStatus(force = false) {
  if (cached && !force) return cached;
  try {
    const r = await fetch(CONFIG.statusPath, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    cached = { server: true, ...(await r.json()) };
  } catch { cached = { server: false, chat: false, image: false }; }
  return cached;
}

// Illustration IA : le prompt est construit à partir du spec (donc du cours) et demande explicitement une image SANS texte.
// Les textes restent ceux du cours, affichés en SVG à côté de l'image.
export async function generateImage(spec, course) {
  const topic = spec.title; const facts = (spec.callouts || spec.panels?.map(p => p.speech) || spec.steps?.map(s => s.text) || spec.branches?.flatMap(b => b.leaves) || []).slice(0, 4).join(' ');
  const prompt = `Illustration pédagogique claire pour un élève de collège (${course.subject || 'cours'}), sujet : ${topic}. Contexte du cours : ${facts}. Style : propre, colorée, sans aucun texte ni lettre ni chiffre dans l'image.`.slice(0, 900);
  let r; try { r = await fetch(CONFIG.apiBase + '/image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt }) }); } catch { throw new Error("Le service d'images n'est pas disponible ici : il demande le serveur local avec une clé configurée (voir README)."); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `Erreur du service d'images (HTTP ${r.status}).`);
  if (j.b64) return 'data:image/png;base64,' + j.b64; if (j.url) return j.url; throw new Error("Réponse du service d'images inattendue.");
}
