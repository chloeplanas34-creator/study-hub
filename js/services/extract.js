// Extraction du texte des documents importés. Ne renvoie QUE du texte réellement extrait.
import { CONFIG } from '../config.js';

const ext = f => (f.name.split('.').pop() || '').toLowerCase();
const isImage = f => f.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'].includes(ext(f));
const isPdf = f => f.type === 'application/pdf' || ext(f) === 'pdf';
const isText = f => f.type.startsWith('text/') || ['txt', 'md', 'markdown', 'csv', 'html', 'htm', 'rtf'].includes(ext(f));

export const ACCEPT = '.pdf,.txt,.md,.html,.htm,.rtf,.csv,image/*';

let pdfjs;
async function loadPdf() {
  if (pdfjs) return pdfjs;
  pdfjs = await import(new URL('../../' + CONFIG.pdf.lib, import.meta.url).href);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../../' + CONFIG.pdf.worker, import.meta.url).href;
  return pdfjs;
}
let tessLoading;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  return tessLoading ||= new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = CONFIG.ocr.lib; s.onload = () => res(window.Tesseract);
    s.onerror = () => { tessLoading = null; rej(new Error("Le module de reconnaissance de texte (OCR) n'a pas pu être chargé : vérifie ta connexion Internet.")); };
    document.head.append(s);
  });
}

async function ocr(source, onProgress, label) {
  const T = await loadTesseract();
  const worker = await T.createWorker(CONFIG.ocr.lang, 1, { logger: m => { if (m.status && onProgress) onProgress(`${label}${m.status === 'recognizing text' ? 'lecture du texte' : 'préparation de l\'OCR'}…`, m.progress); } });
  try { const { data } = await worker.recognize(source); return { text: data.text, confidence: data.confidence }; } finally { await worker.terminate(); }
}

function htmlToText(html) {
  const d = new DOMParser().parseFromString(html, 'text/html'); d.querySelectorAll('script,style').forEach(n => n.remove());
  d.querySelectorAll('h1,h2,h3,h4,p,li,br,tr,div').forEach(n => n.append('\n'));
  return d.body.textContent.replace(/\n{3,}/g, '\n\n');
}
const rtfToText = s => s.replace(/\\par[d]?/g, '\n').replace(/\\'([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\{\\\*[^}]*\}/g, '').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '');

async function pdfPageText(page) {
  const tc = await page.getTextContent(); let out = '', lastY = null, lastX = 0;
  for (const it of tc.items) {
    if (!('str' in it)) continue; const y = it.transform[5];
    if (lastY !== null && Math.abs(y - lastY) > 3) out += '\n'; else if (out && !out.endsWith(' ') && !out.endsWith('\n') && it.transform[4] - lastX > 1) out += ' ';
    out += it.str; lastY = y; lastX = it.transform[4] + (it.width || 0);
  }
  return out;
}

export async function extractFile(file, onProgress = () => { }) {
  if (file.size > CONFIG.limits.maxFileMB * 1048576) throw new Error(`Fichier trop volumineux (max ${CONFIG.limits.maxFileMB} Mo).`);
  const warnings = [];
  if (isPdf(file)) {
    onProgress('Ouverture du PDF…', 0);
    const lib = await loadPdf(); let doc;
    try { doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; }
    catch (e) { throw new Error(e?.name === 'PasswordException' ? 'Ce PDF est protégé par un mot de passe.' : "Ce PDF est illisible ou corrompu."); }
    const parts = []; let usedOcr = false, conf = [];
    for (let i = 1; i <= doc.numPages; i++) {
      onProgress(`Lecture de la page ${i}/${doc.numPages}…`, (i - 1) / doc.numPages);
      const page = await doc.getPage(i); let t = (await pdfPageText(page)).trim();
      if (t.replace(/\s/g, '').length < 40) { // page scannée : OCR
        if (doc.numPages > 12 && i > 12) { warnings.push('OCR limité aux 12 premières pages.'); continue; }
        const vp = page.getViewport({ scale: 2 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        const r = await ocr(c, (m, p) => onProgress(`Page ${i}/${doc.numPages} — ${m}`, p), ''); t = r.text.trim(); usedOcr = true; conf.push(r.confidence);
      }
      parts.push(t);
    }
    const text = parts.join('\n\n').trim();
    if (!text) throw new Error("Aucun texte n'a pu être extrait de ce PDF.");
    if (usedOcr) { const avg = Math.round(conf.reduce((a, b) => a + b, 0) / conf.length); warnings.push(`Texte reconnu par OCR (fiabilité ≈ ${avg} %). Relis-le et corrige les erreurs avant d'enregistrer.`); }
    return { text, method: usedOcr ? 'pdf+ocr' : 'pdf', pages: doc.numPages, warnings, needsReview: usedOcr };
  }
  if (isImage(file)) {
    onProgress('Préparation de l\'image…', 0);
    const bmp = await createImageBitmap(file).catch(() => { throw new Error("Image illisible."); });
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = bmp.width * k; c.height = bmp.height * k; c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const r = await ocr(c, onProgress, ''); const text = r.text.trim();
    if (text.replace(/\s/g, '').length < 15) throw new Error("Aucun texte lisible n'a été reconnu sur cette image. Essaie avec une photo plus nette, bien éclairée et droite.");
    warnings.push(`Texte reconnu par OCR (fiabilité ≈ ${Math.round(r.confidence)} %). Relis-le et corrige les erreurs avant d'enregistrer.`);
    return { text, method: 'ocr', pages: 1, warnings, needsReview: true };
  }
  if (isText(file)) {
    let raw = await file.text(); const e = ext(file);
    if (e === 'html' || e === 'htm') raw = htmlToText(raw); else if (e === 'rtf') raw = rtfToText(raw);
    if (!raw.trim()) throw new Error('Ce fichier est vide.');
    return { text: raw.trim(), method: 'text', pages: 1, warnings, needsReview: false };
  }
  if (['docx', 'doc', 'odt', 'pptx'].includes(ext(file))) throw new Error(`Le format .${ext(file)} n'est pas pris en charge : enregistre le document en PDF (ou copie-colle son texte) puis importe-le.`);
  throw new Error(`Format non pris en charge (${file.type || ext(file) || 'inconnu'}). Formats acceptés : PDF, images, texte.`);
}
