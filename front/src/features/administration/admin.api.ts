export const demandes = {
  en_attente: 'En attente', acceptee: 'Acceptée', refusee: 'Refusée',
} as const;
import { getSessionToken } from '../auth/sessionToken';

export const paiements = {
  en_attente: 'En attente', autorise: 'Autorisé', confirme: 'Confirmé',
  echoue: 'Échoué', annule: 'Annulé',
} as const;

export type FiltresPremium = { statut_demande: string; statut_paiement: string };

export type DemandePremiumAdmin = {
  id: number | string;
  reference: string;
  annonce: string;
  annonceImage?: string;
  partenaire: string;
  partenaireEmail?: string;
  forfait?: string;
  duree?: number;
  montant?: number;
  statut_demande: string;
  statut_paiement: string;
  reference_paiement?: string;
  date_demande?: string;
  date_traitement?: string;
  motif_refus?: string;
  premium_debut?: string;
  premium_fin?: string;
};

const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const chemin = '/admin/premium/demandes';
const objet = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

async function requete(path: string, options: RequestInit = {}) {
  const token = getSessionToken();
  if (!token) throw new Error('Connectez-vous avec un compte administrateur pour accéder aux demandes Premium.');

  const response = await fetch(base + path, {
    ...options,
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const erreur = objet(data);
    const details = Object.values(objet(erreur.errors)).flat().filter((item): item is string => typeof item === 'string');
    throw new Error(details[0] || String(erreur.message ?? (
      response.status === 403 ? 'Accès réservé aux administrateurs.'
        : response.status === 404 ? 'Route ou demande Premium introuvable.'
        : `La requête Premium a échoué (HTTP ${response.status}).`
    )));
  }
  return data;
}

function texte(...valeurs: unknown[]): string | undefined {
  return valeurs.find((valeur): valeur is string => typeof valeur === 'string' && valeur.trim() !== '');
}

function nombre(valeur: unknown): number | undefined {
  if (typeof valeur !== 'number' && typeof valeur !== 'string') return;
  if (valeur === '' || !Number.isFinite(Number(valeur))) return;
  return Number(valeur);
}

function urlPhoto(valeur: unknown): string | undefined {
  const photo = texte(valeur);
  if (!photo) return;

  try {
    if (/^https?:\/\//i.test(photo)) return photo;
    const origine = /^https?:\/\//i.test(base) ? new URL(base).origin : window.location.origin;
    const chemin = photo
      .replace(/^public\/(?=objets\/)/, '')
      .replace(/^\/?objets\//, '/storage/objets/')
      .replace(/^\/?storage\//, '/storage/');
    const cheminStockage = chemin.startsWith('/storage/')
      ? chemin
      : `/storage/${chemin.replace(/^\/+/, '')}`;
    return new URL(cheminStockage, origine).toString();
  } catch {
    return;
  }
}

function normaliser(valeur: unknown): DemandePremiumAdmin {
  const d = objet(valeur);
  const p = objet(d.partenaire);
  const a = objet(d.annonce);
  const f = objet(d.forfait);
  const id = d.id;
  if ((typeof id !== 'number' && typeof id !== 'string') || id === '' || !texte(d.statut_demande)) {
    throw new Error('Une demande Premium reçue est incomplète.');
  }
  return {
    id,
    reference: texte(d.reference) ?? `PREM-${id}`,
    partenaire: texte(d.partenaire, d.partenaire_nom, d.partenaire_surnom, p.surnom,
      [p.prenom, p.nom].filter(item => typeof item === 'string').join(' ')) ?? 'Partenaire',
    partenaireEmail: texte(d.partenaire_email, p.email),
    annonce: texte(d.annonce, d.annonce_nom, a.nom, a.titre, objet(a.objet).nom) ?? 'Annonce',
    annonceImage: urlPhoto(d.annonce_photo ?? d.photo_url ?? a.photo),
    forfait: texte(d.forfait, d.forfait_nom, f.nom, f.libelle),
    duree: nombre(d.duree_semaines ?? f.duree_semaines),
    montant: nombre(d.montant),
    statut_demande: String(d.statut_demande),
    statut_paiement: texte(d.statut_paiement) ?? '',
    date_demande: texte(d.date_demande, d.created_at),
    reference_paiement: texte(d.reference_paiement),
    date_traitement: texte(d.date_traitement),
    motif_refus: texte(d.motif_refus),
    premium_debut: texte(d.premium_debut, a.premium_debut),
    premium_fin: texte(d.premium_fin, a.premium_fin),
  };
}

export async function listerDemandesPremium(filtres: FiltresPremium, signal: AbortSignal) {
  const params = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(filtres)) if (valeur) params.set(cle, valeur);
  const query = params.toString();
  const reponse = await requete(chemin + (query ? `?${query}` : ''), { signal });
  const corps = objet(reponse).data ?? reponse;
  const liste = Array.isArray(corps) ? corps : objet(corps).demandes ?? objet(corps).data;
  if (!Array.isArray(liste)) throw new Error('Laravel doit renvoyer une liste JSON de demandes Premium.');
  return liste.map(normaliser);
}

export async function afficherDemandePremium(id: number | string, signal: AbortSignal) {
  const reponse = await requete(`${chemin}/${encodeURIComponent(id)}`, { signal });
  const corps = objet(reponse).data ?? reponse;
  return normaliser(objet(corps).demande ?? corps);
}

export async function deciderDemandePremium(
  id: number | string, decision: 'accepter' | 'refuser', motif?: string,
) {
  await requete(`${chemin}/${encodeURIComponent(id)}/${decision}`, {
    method: 'POST',
    ...(decision === 'refuser' ? {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ motif_refus: motif }),
    } : {}),
  });
}
