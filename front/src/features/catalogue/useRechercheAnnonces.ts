import { resoudreMediaPublic } from '../../shared/api/publicMedia';
import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type {
  AnnonceRecherche,
  AvisObjet,
  PaginationRecherche,
  RechercheFiltres,
  TriAnnonce,
} from '../annonces/annonces.types';
import { chargerCategoriesAnnonce } from '../annonces/annonces.api';
import { asset } from './catalogue.demo';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const initialFiltres: RechercheFiltres = {
  q: '',
  ville: '',
  categorieId: '',
  prixMax: '',
  tri: 'recent',
  page: 1,
};

function readFiltresFromSearch(search: string): RechercheFiltres {
  const params = new URLSearchParams(search);
  const triParam = params.get('tri');
  const tri: TriAnnonce = triParam === 'prix_asc' || triParam === 'prix_desc' ? triParam : 'recent';
  const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
  return {
    q: params.get('q') || '',
    ville: params.get('ville') || '',
    categorieId: params.get('categorie_id') || '',
    prixMax: params.get('prix_max') || '',
    tri,
    page,
  };
}

export const ETAT_LABELS: Record<string, string> = {
  neuf: 'Neuf',
  tres_bon: 'Très bon état',
  bon: 'Bon état',
  use: 'État correct',
};

const fallbackPhotos: Record<string, string> = {
  perceuses: asset('drill'),
  scies: asset('circular-saw'),
  poncage: asset('orbital-sander'),
  peinture: asset('repair'),
  mesure: asset('spirit-level'),
  jardin: asset('garden'),
  reparation: asset('wrench'),
};

export function formatDateFR(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('fr-FR').format(date);
}

export function formatPrixMAD(value: number | string | null | undefined): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'MAD',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function resolveFallbackAsset(categorie: string | null | undefined): string {
  const normalized = (categorie ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const key = Object.keys(fallbackPhotos).find((candidate) => normalized.includes(candidate));
  return key ? fallbackPhotos[key] : asset('wrench');
}

export function resolveAnnoncePhoto(
  photo: string | null | undefined,
  categorie: string | null | undefined,
): string {
  return resoudreMediaPublic(photo) ?? resolveFallbackAsset(categorie);
}

function isNumberOrNumericString(value: unknown): value is number | string {
  if (typeof value === 'number') return Number.isFinite(value);
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value));
}

function isNullableNumberOrNumericString(value: unknown): value is number | string | null {
  return value === null || isNumberOrNumericString(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isAvisObjet(value: unknown): value is AvisObjet {
  if (!value || typeof value !== 'object') return false;
  const avis = value as Record<string, unknown>;

  return typeof avis.id === 'number'
    && Number.isSafeInteger(avis.id)
    && typeof avis.auteur === 'string'
    && typeof avis.note === 'number'
    && Number.isInteger(avis.note)
    && avis.note >= 1
    && avis.note <= 5
    && typeof avis.commentaire === 'string'
    && isNullableString(avis.date_publication);
}

function isAnnonceRecherche(value: unknown): value is AnnonceRecherche {
  if (!value || typeof value !== 'object') return false;
  const annonce = value as Record<string, unknown>;

  return typeof annonce.annonce_id === 'number'
    && Number.isSafeInteger(annonce.annonce_id)
    && typeof annonce.objet_id === 'number'
    && Number.isSafeInteger(annonce.objet_id)
    && typeof annonce.nom === 'string'
    && (annonce.photos === undefined || annonce.photos === null || (
      Array.isArray(annonce.photos) && annonce.photos.every((photo) => typeof photo === 'string')
    ))
    && (annonce.description === undefined || isNullableString(annonce.description))
    && (annonce.photo === null || typeof annonce.photo === 'string')
    && (annonce.marque === undefined || isNullableString(annonce.marque))
    && (annonce.modele === undefined || isNullableString(annonce.modele))
    && (annonce.etat === undefined || isNullableString(annonce.etat))
    && isNumberOrNumericString(annonce.caution)
    && typeof annonce.categorie_id === 'number'
    && Number.isSafeInteger(annonce.categorie_id)
    && typeof annonce.categorie === 'string'
    && isNumberOrNumericString(annonce.prix_par_jour)
    && typeof annonce.ville === 'string'
    && isNullableNumberOrNumericString(annonce.latitude)
    && isNullableNumberOrNumericString(annonce.longitude)
    && typeof annonce.date_dispo_debut === 'string'
    && typeof annonce.date_dispo_fin === 'string'
    && (typeof annonce.livraison_possible === 'boolean' || isNumberOrNumericString(annonce.livraison_possible))
    && isNumberOrNumericString(annonce.frais_livraison)
    && typeof annonce.partenaire_id === 'number'
    && Number.isSafeInteger(annonce.partenaire_id)
    && isNullableString(annonce.partenaire)
    && (typeof annonce.premium === 'boolean' || isNumberOrNumericString(annonce.premium))
    && isNullableNumberOrNumericString(annonce.note_moyenne)
    && (annonce.avis_objet === undefined
      || (Array.isArray(annonce.avis_objet) && annonce.avis_objet.every(isAvisObjet)));
}

export async function rechercherAnnonces(params: URLSearchParams, signal: AbortSignal): Promise<PaginationRecherche & { data: AnnonceRecherche[] }> {
  const response = await fetch(`${apiBase}/recherche?${params}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Recherche impossible (HTTP ${response.status}).`);
  const result = await response.json();
  if (!Array.isArray(result?.data)) throw new Error('Liste des annonces indisponible.');
  return result;
}

export function useRechercheAnnonces() {
  const { search } = useLocation();
  const [filtres, setFiltres] = useState<RechercheFiltres>(() => readFiltresFromSearch(search));
  const [villes, setVilles] = useState<string[]>([]);
  const [categories, setCategories] = useState<Array<{ id: number; nom: string }>>([]);
  const [annonces, setAnnonces] = useState<AnnonceRecherche[]>([]);
  const [pagination, setPagination] = useState<PaginationRecherche | null>(null);
  const [statut, setStatut] = useState<'chargement' | 'succes' | 'erreur'>('chargement');
  const [erreur, setErreur] = useState('');
  const [optionsError, setOptionsError] = useState('');

  useEffect(() => {
    setFiltres(readFiltresFromSearch(search));
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch(`${apiBase}/recherche/villes`, { signal: controller.signal }).then((response) => response.json()),
      chargerCategoriesAnnonce(controller.signal),
    ]).then(([cityList, categoryList]) => {
      if (!controller.signal.aborted) {
        setVilles(Array.isArray(cityList) ? cityList : []);
        setCategories(categoryList);
      }
    }).catch(() => {
      if (!controller.signal.aborted) setOptionsError('Impossible de charger les options de recherche.');
    });
    return () => controller.abort();
  }, []);

  const load = useCallback(async (signal: AbortSignal) => {
    setStatut('chargement');
    setErreur('');
    const params = new URLSearchParams({ par_page: '12', page: String(filtres.page), tri: filtres.tri });
    if (filtres.q.trim()) params.set('q', filtres.q.trim());
    if (filtres.ville) params.set('ville', filtres.ville);
    if (filtres.categorieId) params.set('categorie_id', filtres.categorieId);
    if (filtres.prixMax) params.set('prix_max', filtres.prixMax);
    try {
      const result = await rechercherAnnonces(params, signal);
      if (!signal.aborted) {
        setAnnonces(result.data);
        setPagination(result.current_page ? result : null);
        setStatut('succes');
      }
    } catch (error) {
      if (!signal.aborted) {
        setErreur(error instanceof Error ? error.message : 'Recherche impossible.');
        setStatut('erreur');
      }
    }
  }, [filtres]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const updateFiltres = (
    next: Partial<RechercheFiltres>,
    options: { resetPage?: boolean } = {},
  ) => {
    setFiltres((current) => ({
      ...current,
      ...next,
      page: options.resetPage === false ? (next.page ?? current.page) : (next.page ?? 1),
    }));
  };
  const resetFiltres = () => setFiltres(initialFiltres);
  const retry = () => updateFiltres({ page: filtres.page }, { resetPage: false });

  return {
    filtres,
    villes,
    categories,
    optionsError,
    statut,
    pagination,
    annonces,
    erreur,
    updateFiltres,
    resetFiltres,
    retry,
  };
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

  const annonce = await response.json();
  if (typeof annonce?.partenaire_id === 'string' && /^\d+$/.test(annonce.partenaire_id)) {
    annonce.partenaire_id = Number(annonce.partenaire_id);
  }
  if (!isAnnonceRecherche(annonce)) {
    throw new Error('La réponse du serveur ne contient pas une annonce valide.');
  }

  return annonce;
}
