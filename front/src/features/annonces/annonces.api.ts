import type { AnnonceFields } from '../../data/annonceDraft';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export type CategorieAnnonce = {
  id: number;
  nom: string;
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
  const token = localStorage.getItem('token');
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
    valeur: fields.valeur,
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
