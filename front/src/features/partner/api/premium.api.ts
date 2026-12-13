import { requetePartenaire } from '../../annonces/annonces.api';

export type ForfaitPremium = {
  id: number;
  duree_semaines: number;
  prix: number;
};

export type DemandePremium = {
  id: number;
  reference: string;
  annonce_id: number;
  forfait_id: number;
  duree_semaines: number;
  montant: number;
  statut_demande: string;
  statut_paiement: string;
};

export type OptionsPremium = {
  annonce: {
    annonce_id: number;
    nom: string;
    statut: string;
    premium_actif: boolean;
    premium_fin: string | null;
  };
  forfaits: ForfaitPremium[];
  demande_a_payer?: DemandePremium | null;
  demande_en_cours: DemandePremium | null;
};

const chemin = (annonceId: number) => `/partenaire/annonces/${annonceId}/premium`;

export async function chargerOptionsPremium(annonceId: number, signal?: AbortSignal) {
  const reponse = await requetePartenaire<{ data?: OptionsPremium }>(chemin(annonceId), { signal });
  const options = reponse?.data;
  if (options?.annonce?.annonce_id !== annonceId || !Array.isArray(options.forfaits)) {
    throw new Error('La réponse des forfaits Premium est invalide.');
  }
  return options;
}

export async function creerDemandePremium(annonceId: number, forfaitId: number) {
  const reponse = await requetePartenaire<{ data?: DemandePremium }>(chemin(annonceId), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ forfait_id: forfaitId }),
  });
  if (reponse?.data?.annonce_id !== annonceId || typeof reponse.data.reference !== 'string') {
    throw new Error('La réponse de la demande Premium est invalide. Rouvrez la fenêtre pour vérifier son statut.');
  }
  return reponse.data;
}

export async function creerSessionPaiementPremium(id: number) {
  const resultat = await requetePartenaire<{ checkoutUrl?: string }>(
    `/partenaire/demandes-premium/${id}/paiement`,
    { method: 'POST' },
  );
  if (!resultat?.checkoutUrl || !resultat.checkoutUrl.startsWith('https://')) {
    throw new Error('Le lien de paiement sécurisé est indisponible.');
  }
  return resultat.checkoutUrl;
}
