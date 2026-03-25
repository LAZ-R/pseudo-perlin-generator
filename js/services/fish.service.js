import { getCompressedFish, getFullFish } from "./fish-generation.service.js";

let DB = null;

export async function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('fishDB', 1);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      const store = db.createObjectStore('fishes', { keyPath: 'id' });

      // optionnel mais utile plus tard
      store.createIndex('rarity', 'rarity', { unique: false });
      store.createIndex('creator', 'creator', { unique: false });
    };

    request.onsuccess = () => {
      DB = request.result;
      resolve(DB);
    };

    request.onerror = () => reject(request.error);
  });
}

export async function clearDB() {
  const tx = DB.transaction('fishes', 'readwrite');
  const store = tx.objectStore('fishes');

  store.clear();

  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = reject;
  });
}

export async function saveFullFish(fullFish) {
  const compressed = getCompressedFish(fullFish);

  const tx = DB.transaction('fishes', 'readwrite');
  const store = tx.objectStore('fishes');

  store.put(compressed);

  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = reject;
  });
}

export async function getFullFishById(fishId) {
  const tx = DB.transaction('fishes', 'readonly');
  const store = tx.objectStore('fishes');

  return new Promise((resolve, reject) => {
    const request = store.get(fishId);

    request.onsuccess = () => {
      if (!request.result) return resolve(null);

      resolve(getFullFish(request.result));
    };

    request.onerror = reject;
  });
}

export async function getAllFullFishes() {
  const tx = DB.transaction('fishes', 'readonly');
  const store = tx.objectStore('fishes');

  return new Promise((resolve, reject) => {
    const request = store.getAll();

    request.onsuccess = () => {
      const fishes = request.result.map(getFullFish);
      resolve(fishes);
    };

    request.onerror = reject;
  });
}

export async function getAllCompressedFishes() {
  const tx = DB.transaction('fishes', 'readonly');
  const store = tx.objectStore('fishes');

  return new Promise((resolve, reject) => {
    const request = store.getAll();

    request.onsuccess = () => {
      const fishes = request.result;
      resolve(fishes);
    };

    request.onerror = reject;
  });
}