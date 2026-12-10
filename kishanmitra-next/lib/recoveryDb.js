const DB_NAME = 'krishimitra-recovery-db';
const DB_VERSION = 1;
const STORE_NAME = 'cases';
const FALLBACK_KEY = 'km-recovery-cases';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('indexeddb_unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadRecoveryCases() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
}

export async function saveRecoveryCase(caseObj) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(caseObj);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const existing = JSON.parse(localStorage.getItem(FALLBACK_KEY) || '[]');
      const idx = existing.findIndex((c) => c.id === caseObj.id);
      if (idx >= 0) existing[idx] = caseObj;
      else existing.unshift(caseObj);
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(existing.slice(0, 30)));
    } catch {
      // ignore storage quota errors
    }
  }
}

export async function deleteRecoveryCase(id) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const existing = JSON.parse(localStorage.getItem(FALLBACK_KEY) || '[]');
      localStorage.setItem(
        FALLBACK_KEY,
        JSON.stringify(existing.filter((c) => c.id !== id))
      );
    } catch {
      // ignore
    }
  }
}
