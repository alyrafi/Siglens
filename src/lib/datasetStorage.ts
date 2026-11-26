import type { KeypointSample } from './bisindoEngine';

const IDB_NAME = 'signlens_personal_bisindo_db_v2';
const IDB_VERSION = 1;
const STORE_NAME = 'dataset_records';
const RECORD_KEY = 'personal_recorded_samples';
const FALLBACK_LS_KEY = 'signlens_personal_bisindo_v2';

export interface StoragePersistenceInfo {
  engine: 'indexeddb' | 'localstorage';
  persistent: boolean;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB tidak tersedia pada browser ini.'));
      return;
    }

    const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Gagal membuka IndexedDB.'));
  });
}

/**
 * Requests browser persistent storage permission so Safari/Chrome does not evict
 * the user's recorded 30-frame BISINDO dataset under storage pressure.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    const already = await navigator.storage.persisted?.();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function loadPermanentDataset(): Promise<{
  samples: KeypointSample[];
  info: StoragePersistenceInfo;
}> {
  const persistent = await requestPersistentStorage();

  try {
    const db = await openDatabase();
    const samples = await new Promise<KeypointSample[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => {
        const val = req.result;
        resolve(Array.isArray(val) ? (val as KeypointSample[]) : []);
      };
      req.onerror = () => reject(req.error ?? new Error('Gagal membaca IndexedDB.'));
    });
    db.close();
    return { samples, info: { engine: 'indexeddb', persistent } };
  } catch {
    // Fallback to localStorage if IndexedDB is blocked (e.g. strict private browsing)
    try {
      const raw = window.localStorage.getItem(FALLBACK_LS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return {
        samples: Array.isArray(parsed) ? (parsed as KeypointSample[]) : [],
        info: { engine: 'localstorage', persistent },
      };
    } catch {
      return { samples: [], info: { engine: 'localstorage', persistent: false } };
    }
  }
}

export async function savePermanentDataset(
  samples: KeypointSample[]
): Promise<StoragePersistenceInfo> {
  const persistent = await requestPersistentStorage();

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(samples, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal menyimpan ke IndexedDB.'));
    });
    db.close();
    return { engine: 'indexeddb', persistent };
  } catch {
    try {
      window.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(samples));
    } catch {
      // ignore quota error on fallback
    }
    return { engine: 'localstorage', persistent };
  }
}

export async function clearPermanentDataset(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal menghapus IndexedDB.'));
    });
    db.close();
  } catch {
    // fallback cleanup below
  }
  try {
    window.localStorage.removeItem(FALLBACK_LS_KEY);
  } catch {
    // ignore
  }
}
