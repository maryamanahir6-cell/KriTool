import { getSessionToken } from '../auth/sessionToken';

export type FiltresRevenus =
  | { filtre: 'aujourd_hui' }
  | { filtre: 'personnalise'; date_debut: string; date_fin: string };

export type StatistiquesRevenus = {
  montant_locations: number;
  commissions_locations: number;
  revenus_premium: number;
  revenu_total_plateforme: number;
  nombre_paiements: number;
};

export type PointEvolutionRevenus = {
  date: string;
  revenus_locations: number;
  revenus_premium: number;
  revenu_total: number;
};

export type TransactionRevenu = {
  id: number | string;
  type_paiement: string;
  montant: number;
  statut: string;
  reference_transaction?: string | null;
  date_paiement: string;
  reservation_id?: number | string | null;
  demande_premium_id?: number | string | null;
  revenu_plateforme: number;
};

export type PageTransactionsRevenus = {
  data: TransactionRevenu[];
  current_page: number;
  last_page: number;
  total: number;
};

const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const chemin = '/admin/revenus';
type Objet = Record<string, unknown>;

function objet(value: unknown): Objet {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Objet : {};
}

function nombre(value: unknown, nom: string): number {
  const parsed = typeof value === "number" || (typeof value === "string" && value.trim() !== "") ? Number(value) : NaN;
  if (!Number.isFinite(parsed)) throw new Error(`La réponse du serveur contient une valeur invalide pour « ${nom} ».`);
  return parsed;
}

function texte(value: unknown, nom: string): string {
  if (typeof value !== 'string' || value === '') throw new Error(`La réponse du serveur ne contient pas « ${nom} ».`);
  return value;
}

async function requete(path: string, filtres: FiltresRevenus, signal: AbortSignal, page?: number) {
  const token = getSessionToken();
  if (!token) throw new Error('Connectez-vous avec un compte administrateur pour consulter les revenus.');

  const params = new URLSearchParams({ filtre: filtres.filtre });
  if (page !== undefined) params.set('page', String(page));
  if (filtres.filtre === 'personnalise') {
    params.set('date_debut', filtres.date_debut);
    params.set('date_fin', filtres.date_fin);
  }
  const response = await fetch(`${base}${chemin}${path}?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const body = objet(data);
    const errors = objet(body.errors);
    const details = Object.values(errors).flat().find((item): item is string => typeof item === 'string');
    throw new Error(details || String(body.message ?? (
      response.status === 403 ? 'Accès réservé aux administrateurs.'
        : response.status === 404 ? 'Route des revenus introuvable.'
        : `La requête des revenus a échoué (HTTP ${response.status}).`
    )));
  }
  return objet(data);
}

export async function chargerStatistiquesRevenus(filtres: FiltresRevenus, signal: AbortSignal) {
  const reponse = await requete('/statistiques', filtres, signal);
  const stats = objet(reponse.statistiques);
  return {
    montant_locations: nombre(stats.montant_locations, 'montant_locations'),
    commissions_locations: nombre(stats.commissions_locations, 'commissions_locations'),
    revenus_premium: nombre(stats.revenus_premium, 'revenus_premium'),
    revenu_total_plateforme: nombre(stats.revenu_total_plateforme, 'revenu_total_plateforme'),
    nombre_paiements: nombre(stats.nombre_paiements, 'nombre_paiements'),
  } satisfies StatistiquesRevenus;
}

export async function chargerEvolutionRevenus(filtres: FiltresRevenus, signal: AbortSignal) {
  const reponse = await requete('/evolution', filtres, signal);
  if (!Array.isArray(reponse.evolution)) throw new Error('Le serveur doit renvoyer une liste d’évolution des revenus.');
  return reponse.evolution.map((value): PointEvolutionRevenus => {
    const point = objet(value);
    return {
      date: texte(point.date, 'date'),
      revenus_locations: nombre(point.revenus_locations, 'revenus_locations'),
      revenus_premium: nombre(point.revenus_premium, 'revenus_premium'),
      revenu_total: nombre(point.revenu_total, 'revenu_total'),
    };
  });
}

export async function chargerTransactionsRevenus(
  filtres: FiltresRevenus, page: number, signal: AbortSignal,
) {
  const reponse = await requete('/transactions', filtres, signal, page);
  const pageData = objet(reponse.transactions);
  if (!Array.isArray(pageData.data)) throw new Error('Le serveur doit renvoyer une page de transactions.');
  const data = pageData.data.map((value): TransactionRevenu => {
    const transaction = objet(value);
    const id = transaction.id;
    if ((typeof id !== 'number' && typeof id !== 'string') || id === '') {
      throw new Error('Une transaction reçue ne contient pas d’identifiant valide.');
    }
    return {
      id,
      type_paiement: texte(transaction.type_paiement, 'type_paiement'),
      montant: nombre(transaction.montant, 'montant'),
      statut: texte(transaction.statut, 'statut'),
      reference_transaction: typeof transaction.reference_transaction === 'string'
        ? transaction.reference_transaction : null,
      date_paiement: texte(transaction.date_paiement, 'date_paiement'),
      reservation_id: typeof transaction.reservation_id === 'number' || typeof transaction.reservation_id === 'string'
        ? transaction.reservation_id : null,
      demande_premium_id: typeof transaction.demande_premium_id === 'number' || typeof transaction.demande_premium_id === 'string'
        ? transaction.demande_premium_id : null,
      revenu_plateforme: nombre(transaction.revenu_plateforme, 'revenu_plateforme'),
    };
  });
  return {
    data,
    current_page: nombre(pageData.current_page, 'current_page'),
    last_page: nombre(pageData.last_page, 'last_page'),
    total: nombre(pageData.total, 'total'),
  } satisfies PageTransactionsRevenus;
}
