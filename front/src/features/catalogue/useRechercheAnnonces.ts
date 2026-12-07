import type { AnnonceRecherche } from '../annonces/annonces.types';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export const ETAT_LABELS: Record<string, string> = {
  neuf: 'Neuf',
  bon: 'Bon état',
  use: 'Usagé',
};

const fallbackPhotos: Record<string, string> = {
  perceuses: '/kritool/drill.webp',
  scies: '/kritool/circular-saw.webp',
  poncage: '/kritool/orbital-sander.webp',
  peinture: '/kritool/repair.webp',
  mesure: '/kritool/spirit-level.webp',
};

export function formatDateFR(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('fr-FR').format(date);
}

export function formatPrixMAD(value: number | string | null | undefined) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'MAD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function resolveFallbackAsset(categorie: string | null | undefined) {
  const normalized = (categorie ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const key = Object.keys(fallbackPhotos).find((candidate) => normalized.includes(candidate));
  return key ? fallbackPhotos[key] : '/kritool/wrench.webp';
}

export function resolveAnnoncePhoto(
  photo: string | null | undefined,
  categorie: string | null | undefined,
) {
  if (!photo) return resolveFallbackAsset(categorie);
  if (/^(https?:)?\/\//i.test(photo) || photo.startsWith('/')) return photo;
  return `/storage/${photo.replace(/^\/+/, '')}`;
}

function isAnnonceRecherche(value: unknown): value is AnnonceRecherche {
  if (!value || typeof value !== 'object') return false;
  const annonce = value as Record<string, unknown>;

  return Number.isSafeInteger(annonce.annonce_id)
    && Number.isSafeInteger(annonce.objet_id)
    && typeof annonce.nom === 'string'
    && typeof annonce.categorie === 'string'
    && typeof annonce.ville === 'string'
    && typeof annonce.partenaire === 'string'
    && typeof annonce.prix_par_jour === 'number'
    && typeof annonce.caution === 'number'
    && (annonce.photo === null || typeof annonce.photo === 'string')
    && typeof annonce.livraison_possible === 'boolean'
    && typeof annonce.frais_livraison === 'number'
    && typeof annonce.date_dispo_debut === 'string'
    && typeof annonce.date_dispo_fin === 'string';
}

export async function trouverAnnonceParId(
  id: number,
  signal: AbortSignal,
): Promise<AnnonceRecherche | null> {
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new RangeError('L’identifiant de l’annonce doit être un entier positif.');
  }

  let response: Response;
  try {
    response = await fetch(`${apiBase}/recherche/${id}`, {
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error('Impossible de joindre le serveur pour charger cette annonce.');
  }

  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Impossible de charger l’annonce (HTTP ${response.status}).`);
  }

  const annonce: unknown = await response.json();
  if (!isAnnonceRecherche(annonce)) {
    throw new Error('La réponse du serveur ne contient pas une annonce valide.');
  }

  return annonce;
}