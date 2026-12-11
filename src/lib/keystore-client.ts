"use client";

const DB_NAME = "sisimasjid_e2ee_keystore";
const STORE_NAME = "private_keys";
const DB_VERSION = 1;

const memoryKeys = new Map<string, CryptoKey>();

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB tidak tersedia pada browser ini."));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Gagal membuka keystore"));
  });
}

export async function storeLocalPrivateKey(
  userId: string,
  privateKey: CryptoKey
): Promise<void> {
  memoryKeys.set(userId, privateKey);
  try {
    const db = await openKeyDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(privateKey, userId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Fallback gracefully to in-memory keystore if IndexedDB is restricted
  }
}

export async function loadLocalPrivateKey(
  userId: string
): Promise<CryptoKey | null> {
  const cached = memoryKeys.get(userId);
  if (cached) return cached;

  try {
    const db = await openKeyDb();
    const key = await new Promise<CryptoKey | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(userId);
      req.onsuccess = () => resolve((req.result as CryptoKey | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (key) {
      memoryKeys.set(userId, key);
    }
    return key;
  } catch {
    return null;
  }
}

export async function clearLocalPrivateKey(userId: string): Promise<void> {
  memoryKeys.delete(userId);
  try {
    const db = await openKeyDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(userId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore cleanup errors on restricted origins
  }
}

export async function wipeAllLocalCryptoState(): Promise<void> {
  memoryKeys.clear();
  if (typeof window !== "undefined") {
    for (const storage of [window.localStorage, window.sessionStorage]) {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (key && key.startsWith("sisimasjid_")) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach((k) => storage.removeItem(k));
      } catch {
        // Ignore storage errors
      }
    }

    if ("indexedDB" in window) {
      try {
        const db = await openKeyDb();
        await new Promise<void>((resolve) => {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
        db.close();
      } catch {
        // Ignore IndexedDB errors
      }
    }
  }
}
