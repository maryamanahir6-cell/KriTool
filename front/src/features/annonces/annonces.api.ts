import { getSessionToken } from '../auth/sessionToken';
import type { AnnonceFields } from '../partner/data/annonceDraft';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

function normaliserAnnonce(annonce: AnnoncePartenaire): AnnoncePartenaire {
  const origineApi = /^https?:\/\//i.test(apiBase)
    ? new URL(apiBase).origin
    : window.location.origin;

  const photos = Array.isArray(annonce.photos)
    ? annonce.photos.map((photo) => ({
        ...photo,
        url: new URL(photo.url, origineApi).toString(),
      }))
    : annonce.photos;

  return {
    ...annonce,
    photo_url: annonce.photo_url ? new URL(annonce.photo_url, origineApi).toString() : null,
    photos,
  };
}

export type CategorieAnnonce = {
  id: number;
  nom: string;
};

export type AnnoncePartenaire = {
  annonce_id: number;
  objet_id: number;
  nom: string;
  description: string | null;
  marque: string | null;
  modele: string | null;
  etat: string;
  quantite: number;
  caution: number;
  valeur: number | null;
  categorie_id: number;
  categorie: string;
  ville: string;
  prix_par_jour: number;
  frais_livraison: number;
  livraison_possible: boolean;
  date_dispo_debut: string;
  date_dispo_fin: string;
  photo_url: string | null;
  photos?: Array<{ id: number | string; url: string }>;
  statut: 'active' | 'archivee';
};

type AnnoncePubliee = {
  annonce_id: number;
  objet_id: number;
  nom: string;
  prix_par_jour: number;
  ville: string;
  statut: string;
  photos: string[];
};

const messagesErreurApi: Record<string, string> = {
  CODE_EXPIRE: 'Le code a expiré. Demandez un nouveau code.',
  CODE_INCORRECT: 'Le code saisi est incorrect.',
  CODE_TENTATIVES_MAX: 'Le nombre maximal de tentatives est atteint. Demandez un nouveau code.',
  DEMANDE_DEJA_TRAITEE: 'Cette demande a déjà été traitée.',
  DEMANDE_DEJA_EN_COURS: 'Une demande Premium est déjà en cours pour cette annonce.',
  FORFAIT_INDISPONIBLE: 'Ce forfait Premium n’est plus disponible.',
  OBJET_DEJA_RESERVE: 'Cet objet a déjà une réservation active.',
  PROFIL_ACCES_EXPIRE: 'L’autorisation de consultation a expiré. Demandez un nouveau code.',
  SERVICE_INDISPONIBLE: 'Le service est momentanément indisponible. Réessayez dans quelques instants.',
  STOCK_INSUFFISANT: 'Le stock est insuffisant pour cette période.',
};

function messageErreurHttp(status: number): string {
  if (status === 401) return 'Ta session a expiré. Reconnecte-toi.';
  if (status === 403) return 'Cette action est réservée aux partenaires.';
  if (status === 422) return 'Vérifiez les informations saisies puis réessayez.';
  if (status === 429) return 'Trop de tentatives. Patientez avant de réessayer.';
  if (status >= 500) return 'Le service est momentanément indisponible. Réessayez dans quelques instants.';
  return 'La requête n’a pas pu aboutir. Réessayez.';
}

export async function requetePartenaire<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getSessionToken();
  if (!token) throw new Error('Connecte-toi avec ton compte partenaire.');

  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        ...init.headers,
      },
    });
  } catch {
    throw new Error('Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.');
  }

  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) throw new Error('Ta session a expiré. Reconnecte-toi.');
    if (response.status === 403) throw new Error('Cette action est réservée aux partenaires.');

    const body = result as { errors?: Record<string, string[]>; message?: string; code?: string } | null;
    const errors = body?.errors ? Object.values(body.errors).flat() : [];
    throw Object.assign(
      new Error(
        errors.join(' ')
          || (body?.code ? messagesErreurApi[body.code] : undefined)
          || body?.message
          || messageErreurHttp(response.status),
      ),
      { status: response.status, code: body?.code },
    );
  }

  return result as T;
}

export async function chargerAnnoncesPartenaire(signal: AbortSignal): Promise<AnnoncePartenaire[]> {
  const result = await requetePartenaire<{ data?: AnnoncePartenaire[] }>('/partenaire/annonces', { signal });
  if (!Array.isArray(result?.data)) {
    throw new Error('La liste des annonces reçue est invalide.');
  }
  return result.data.map(normaliserAnnonce);
}

export async function chargerAnnoncePartenaire(id: number, signal: AbortSignal): Promise<AnnoncePartenaire> {
  const result = await requetePartenaire<{ data?: AnnoncePartenaire }>(`/partenaire/annonces/${id}`, { signal });
  if (!result?.data || result.data.annonce_id !== id) {
    throw new Error('Les informations de cette annonce sont invalides.');
  }
  return normaliserAnnonce(result.data);
}

export type ModificationAnnonce = {
  nom: string;
  categorie_id: number;
  description: string;
  marque: string;
  modele: string;
  etat: string;
  caution: number;
  prix_par_jour: number;
  ville: string;
  date_dispo_debut: string;
  date_dispo_fin: string;
};

export async function modifierAnnoncePartenaire(
  id: number,
  fields: ModificationAnnonce,
  photo?: File | null,
): Promise<AnnoncePartenaire> {
  let requete: RequestInit;
  if (photo) {
    const body = new FormData();
    body.set('_method', 'PATCH');
    for (const [champ, valeur] of Object.entries(fields)) {
      body.set(champ, String(valeur));
    }
    body.set('photo', photo);
    requete = { method: 'POST', body };
  } else {
    requete = {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
    };
  }
  const result = await requetePartenaire<{ data?: AnnoncePartenaire }>(
    `/partenaire/annonces/${id}`, requete,
  );
  if (!result?.data || result.data.annonce_id !== id) {
    throw new Error('La réponse de modification est invalide.');
  }
  return normaliserAnnonce(result.data);
}

export async function changerStatutAnnoncePartenaire(
  id: number,
  statut: AnnoncePartenaire['statut'],
): Promise<AnnoncePartenaire> {
  const result = await requetePartenaire<{ data?: AnnoncePartenaire }>(`/partenaire/annonces/${id}/statut`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ statut }),
  });
  if (!result?.data || result.data.annonce_id !== id) {
    throw new Error('La réponse de mise à jour du statut est invalide.');
  }
  return normaliserAnnonce(result.data);
}

export async function chargerCategoriesAnnonce(signal: AbortSignal): Promise<CategorieAnnonce[]> {
  const response = await fetch(`${apiBase}/recherche/categories`, {
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Impossible de charger les catégories (HTTP ${response.status}).`);
  }

  const categories: unknown = await response.json();
  if (!Array.isArray(categories)) {
    throw new Error('La liste des catégories reçue est invalide.');
  }
  return categories;
}

export async function publierAnnonce(fields: AnnonceFields, photos: File[]): Promise<AnnoncePubliee> {
  const token = getSessionToken();
  if (!token) throw new Error('Connecte-toi avec ton compte partenaire.');

  const livraison = fields.remise === 'livraison';
  const body = new FormData();
  const donnees = {
    nom: fields.nom.trim(),
    categorie_id: fields.categorie,
    description: fields.description.trim(),
    marque: fields.marque.trim(),
    modele: fields.modele.trim(),
    etat: fields.etat,
    quantite: fields.quantite,
    caution: fields.caution,
    prix_par_jour: fields.prix,
    ville: fields.ville.trim(),
    date_dispo_debut: fields.debut,
    date_dispo_fin: fields.fin,
    livraison_possible: livraison ? '1' : '0',
    frais_livraison: livraison ? fields.fraisLivraison : '0',
  };

  for (const [field, value] of Object.entries(donnees)) {
    if (value !== '') body.append(field, value);
  }

  for (const photo of photos) {
    body.append('photos[]', photo);
  }

  let response: Response;
  try {
    response = await fetch(`${apiBase}/partenaire/annonces`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      body,
    });
  } catch {
    throw new Error('Réponse de Laravel indisponible. Vérifie dans le catalogue si l’annonce a été publiée avant de réessayer.');
  }

  if (response.status === 401) {
    throw new Error('Ta session a expiré. Reconnecte-toi avant de publier.');
  }
  if (response.status === 413) {
    throw new Error('Les photos dépassent la taille totale acceptée par le serveur.');
  }

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const errors = result?.errors ? Object.values(result.errors as Record<string, string[]>).flat() : [];
    throw new Error(errors.join(' ') || result?.message || `Publication impossible (HTTP ${response.status}).`);
  }
  if (!Number.isInteger(result?.annonce?.annonce_id)) {
    throw new Error('Réponse de publication inattendue. Vérifie le catalogue avant de réessayer.');
  }

  return result.annonce;
}
