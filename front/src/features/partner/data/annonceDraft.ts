export type AnnonceFields = {
  nom: string;
  categorie: string;
  description: string;
  marque: string;
  modele: string;
  fraisLivraison: string;
  etat: string;
  ville: string;
  prix: string;
  caution: string;
  remise: string;
  debut: string;
  fin: string;
};

const STORE = 'brouillons';
const DRAFT_KEY = 'nouvelle-annonce';

function openDraftDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('kritool-annonces', 1);

    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function clearAnnonceDraft(): Promise<void> {
  const database = await openDraftDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      store.delete(DRAFT_KEY);

      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}
