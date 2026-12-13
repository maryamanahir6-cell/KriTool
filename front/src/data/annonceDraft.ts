export type AnnonceFields = {
  nom: string;
  categorie: string;
  description: string;
  marque: string;
  modele: string;
  quantite: string;
  valeur: string;
  fraisLivraison: string;
  etat: string;
  ville: string;
  prix: string;
  caution: string;
  remise: string;
  debut: string;
  fin: string;
};

type AnnonceDraft = {
  fields: AnnonceFields;
  photos: File[];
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

export async function readAnnonceDraft(): Promise<AnnonceDraft | undefined> {
  const database = await openDraftDatabase();

  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readonly');
      const request = transaction.objectStore(STORE).get(DRAFT_KEY);

      transaction.oncomplete = () => resolve(request.result as AnnonceDraft | undefined);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

async function writeAnnonceDraft(draft: AnnonceDraft | null): Promise<void> {
  const database = await openDraftDatabase();

  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite');
      const store = transaction.objectStore(STORE);
      if (draft) store.put(draft, DRAFT_KEY);
      else store.delete(DRAFT_KEY);

      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export function saveAnnonceDraft(draft: AnnonceDraft): Promise<void> {
  return writeAnnonceDraft(draft);
}

export function clearAnnonceDraft(): Promise<void> {
  return writeAnnonceDraft(null);
}
