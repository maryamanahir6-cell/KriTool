import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { asset } from '../../catalogue';
import type { AnnonceRecherche, PaginationRecherche, RechercheFiltres, TriAnnonce } from '../annonces/annonces.types';
import { chargerCategoriesAnnonce } from '../annonces/annonces.api';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const initialFiltres: RechercheFiltres = { q: '', ville: '', categorieId: '', prixMax: '', tri: 'recent', page: 1 };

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

export function formatPrixMAD(value: number | string | null | undefined): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(amount);
}

export function formatDateFR(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('fr-FR').format(date);
}

export function resolveFallbackAsset(category: string | null | undefined): string {
  const normalized = String(category ?? '').toLowerCase();
  const image = normalized.includes('jardin') ? 'garden' : normalized.includes('répar') || normalized.includes('repair') ? 'wrench' : 'drill';
  return asset(image);
}

export function resolveAnnoncePhoto(photo: string | null | undefined, category?: string | null): string {
  if (!photo) return resolveFallbackAsset(category);
  if (/^(https?:|data:|\/)/.test(photo)) return photo;
  return `${apiBase}/storage/${photo.replace(/^storage\//, '')}`;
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
      const response = await fetch(`${apiBase}/recherche?${params}`, { signal, headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(`Recherche impossible (HTTP ${response.status}).`);
      const result = await response.json();
      if (!signal.aborted) {
        setAnnonces(Array.isArray(result.data) ? result.data : []);
        setPagination(result.current_page ? result : null);
        setStatut('succes');
      }
    } catch (error) {
      if (!signal.aborted) { setErreur(error instanceof Error ? error.message : 'Recherche impossible.'); setStatut('erreur'); }
    }
  }, [filtres]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const updateFiltres = (next: Partial<RechercheFiltres>, options: { resetPage?: boolean } = {}) => {
    setFiltres((current) => ({ ...current, ...next, page: options.resetPage === false ? (next.page ?? current.page) : (next.page ?? 1) }));
  };
  const resetFiltres = () => setFiltres(initialFiltres);
  const retry = () => updateFiltres({ page: filtres.page }, { resetPage: false });

  return { filtres, villes, categories, optionsError, statut, pagination, annonces, erreur, updateFiltres, resetFiltres, retry };
}

export async function trouverAnnonceParId(id: number, signal?: AbortSignal): Promise<AnnonceRecherche | null> {
  const response = await fetch(`${apiBase}/recherche?par_page=50`, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('Impossible de charger la fiche objet.');
  const result = await response.json();
  return (result.data ?? []).find((item: AnnonceRecherche) => Number(item.annonce_id) === id) ?? null;
}
