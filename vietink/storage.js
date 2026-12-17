const DB_NAME = 'ink-study-db';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_PDFS = 'pdfs';

let dbPromise = null;

export function openStorageDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) db.createObjectStore(STORE_KV);
      if (!db.objectStoreNames.contains(STORE_PDFS)) db.createObjectStore(STORE_PDFS);
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => { req.result.close(); dbPromise = null; };
      resolve(req.result);
    };
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  }).catch(error => { dbPromise = null; throw error; });
  return dbPromise;
}

// Keep the v1 database and read old single-record libraries on first open.
// One transaction covers the revision, the index and all modified notes.
export async function idbGetLibrary() {
  const db = await openStorageDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_KV, 'readonly');
    const kv = tx.objectStore(STORE_KV);
    const req = kv.get('library');
    let result;
    req.onsuccess = () => {
      result = req.result || null;
      if (!result?.splitNotes) return;
      for (const note of [...result.notes, ...(result.trash || [])]) {
        const read = kv.get('pages:' + note.id);
        read.onsuccess = () => {
          if (!Array.isArray(read.result)) { tx.abort(); return; }
          note.pages = read.result;
        };
      }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error || new Error('Không đọc được các trang đã lưu.'));
  });
}

export async function idbSetLibrary(lib, previous, revision, retainedPdfs = new Set()) {
  const db = await openStorageDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_KV, STORE_PDFS], 'readwrite');
    const kv = tx.objectStore(STORE_KV);
    const read = kv.get('revision');
    let failure;
    read.onsuccess = () => {
      if ((read.result ?? 0) !== revision) {
        failure = new DOMException('Sổ tay đã được sửa trong cửa sổ khác.', 'VersionError');
        tx.abort();
        return;
      }
      try {
        const old = new Map([...(previous?.notes || []), ...(previous?.trash || [])].map(n => [n.id, n.pages]));
        const oldPdfs = new Set();
        for (const pages of old.values()) {
          for (const p of pages) if (p.bg?.pdfId) oldPdfs.add(p.bg.pdfId);
        }
        const indexNote = ({ pages, ...meta }) => {
          if (old.get(meta.id) !== pages) kv.put(pages, 'pages:' + meta.id);
          for (const p of pages) oldPdfs.delete(p.bg?.pdfId);
          old.delete(meta.id);
          return meta;
        };
        const notes = lib.notes.map(indexNote);
        const trash = (lib.trash || []).map(indexNote);
        for (const id of old.keys()) kv.delete('pages:' + id);
        for (const id of oldPdfs) if (!retainedPdfs.has(id)) tx.objectStore(STORE_PDFS).delete(id);
        kv.put({ ...lib, notes, trash, splitNotes: true, revision: revision + 1 }, 'library');
        kv.put(revision + 1, 'revision');
      } catch (err) {
        failure = err;
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(revision + 1);
    tx.onabort = () => reject(failure || tx.error || new Error('Không lưu được sổ tay.'));
  });
}

export async function idbSavePdf(pdfId, buffer) {
  if (!pdfId || !buffer) return false;
  const db = await openStorageDb();
  const copy = buffer instanceof ArrayBuffer ? buffer.slice(0) : buffer.buffer.slice(0);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PDFS, 'readwrite');
    const req = tx.objectStore(STORE_PDFS).put(copy, pdfId);
    tx.oncomplete = () => resolve(true);
    tx.onabort = () => reject(tx.error || req.error);
  });
}

export async function idbLoadPdf(pdfId) {
  if (!pdfId) return null;
  const db = await openStorageDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PDFS, 'readonly');
    const req = tx.objectStore(STORE_PDFS).get(pdfId);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function idbDeletePdf(pdfId) {
  if (!pdfId) return false;
  const db = await openStorageDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PDFS, 'readwrite');
    tx.objectStore(STORE_PDFS).delete(pdfId);
    tx.oncomplete = () => resolve(true);
    tx.onabort = () => reject(tx.error || req.error);
  });
}

export function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(parts.join(''));
}

export function base64ToArrayBuffer(base64) {
  const bin = atob(base64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
