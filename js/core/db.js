// Couche de données : IndexedDB (stockage local, rien ne quitte l'appareil).
const DB_NAME = 'studyhub', DB_VERSION = 1;
export const STORES = ['courses', 'folders', 'visuals', 'cards', 'quizResults', 'concepts', 'sessions', 'favorites', 'activity', 'kv'];
let dbp;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const rq = indexedDB.open(DB_NAME, DB_VERSION);
    rq.onupgradeneeded = () => { for (const s of STORES) if (!rq.result.objectStoreNames.contains(s)) rq.result.createObjectStore(s, { keyPath: 'id' }); };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(new Error("Impossible d'ouvrir la base locale (navigation privée ou stockage bloqué ?)"));
  });
  return dbp;
}
const tx = async (store, mode, fn) => {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode); const out = fn(t.objectStore(store));
    t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
    t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Transaction annulée'));
  });
};
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const db = {
  put: (s, o) => tx(s, 'readwrite', st => st.put(o)).then(() => o),
  putMany: (s, arr) => tx(s, 'readwrite', st => { arr.forEach(o => st.put(o)); }),
  get: (s, id) => tx(s, 'readonly', st => st.get(id)),
  all: (s) => tx(s, 'readonly', st => st.getAll()).then(r => r || []),
  del: (s, id) => tx(s, 'readwrite', st => st.delete(id)),
  delMany: (s, ids) => tx(s, 'readwrite', st => { ids.forEach(i => st.delete(i)); }),
  clear: (s) => tx(s, 'readwrite', st => st.clear()),
  async kvGet(key, def) { const r = await db.get('kv', key); return r ? r.value : def; },
  kvSet: (key, value) => db.put('kv', { id: key, value }),
  async exportAll() { const o = { app: 'study-hub', version: 1, date: new Date().toISOString() }; for (const s of STORES) o[s] = await db.all(s); return o; },
  async importAll(o) {
    if (!o || o.app !== 'study-hub') throw new Error("Ce fichier n'est pas une sauvegarde STUDY HUB.");
    for (const s of STORES) if (Array.isArray(o[s])) { await db.clear(s); await db.putMany(s, o[s]); }
  },
  async wipe() { for (const s of STORES) await db.clear(s); },
};

// journal d'activité (limité à 200 entrées)
export async function logActivity(type, label, link) {
  await db.put('activity', { id: uid(), ts: Date.now(), type, label, link });
  const all = await db.all('activity');
  if (all.length > 200) { all.sort((a, b) => a.ts - b.ts); await db.delMany('activity', all.slice(0, all.length - 200).map(a => a.id)); }
}

// paramètres
const DEFAULTS = { name: '', theme: 'auto', sessionSize: 20, newPerDay: 10, level: '3e' };
export async function getSettings() { return { ...DEFAULTS, ...(await db.kvGet('settings', {})) }; }
export async function saveSettings(s) { await db.kvSet('settings', s); if (s.theme) localStorage.setItem('sh-theme', s.theme); }
