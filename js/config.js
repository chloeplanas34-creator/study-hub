// Configuration des services externes.
// AUCUNE clé n'est ici : les clés vivent dans le fichier .env, lu uniquement par le serveur (server/server.ps1).
// Le navigateur ne parle qu'à /api/* ; c'est le serveur qui contacte les fournisseurs.
export const CONFIG = {
  apiBase: '/api',                 // proxy serveur (IA, images)
  statusPath: '/api/status',       // indique quels services sont configurés
  ocr: {                           // OCR exécuté dans le navigateur (aucune donnée envoyée à un serveur du projet)
    lib: 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
    lang: 'fra',
  },
  pdf: { lib: 'vendor/pdf.min.mjs', worker: 'vendor/pdf.worker.min.mjs' },
  limits: { maxFileMB: 25, maxTextChars: 200000 },
  srs: { newPerDay: 10, sessionSize: 20, dailySoftCap: 80 },
};
