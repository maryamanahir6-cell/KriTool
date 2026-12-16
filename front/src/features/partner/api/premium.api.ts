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

export type PaiementPremium = {
  id: number;
  annonce_id: number;
  reference: string;
  nom: string;
  duree_semaines: number;
  montant: number | string;
  statut_demande: string;
  statut_paiement: string;
  reference_paiement: string | null;
};

function cheminForfaits(annonceId: number) {
  return `/partenaire/annonces/${annonceId}/premium`;
}

function cheminPaiement(demandeId: number) {
  return `/partenaire/demandes-premium/${demandeId}/paiement`;
}

export async function chargerOptionsPremium(
  annonceId: number,
  signal?: AbortSignal,
): Promise<OptionsPremium> {
  const reponse = await requetePartenaire<{ data?: OptionsPremium }>(
    cheminForfaits(annonceId),
    { signal },
  );

  const options = reponse?.data;

  if (
    options?.annonce?.annonce_id !== annonceId ||
    !Array.isArray(options.forfaits)
  ) {
    throw new Error('La réponse des forfaits Premium est invalide.');
  }

  return options;
}

export async function creerDemandePremium(
  annonceId: number,
  forfaitId: number,
): Promise<DemandePremium> {
  const reponse = await requetePartenaire<{ data?: DemandePremium }>(
    cheminForfaits(annonceId),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ forfait_id: forfaitId }),
    },
  );

  const demande = reponse?.data;

  if (
    demande?.annonce_id !== annonceId ||
    typeof demande.reference !== 'string'
  ) {
    throw new Error(
      'La création de la demande Premium reste à vérifier. Rouvrez le forfait pour consulter son statut.',
    );
  }

  return demande;
}

export async function lirePaiementPremium(
  demandeId: number,
  signal: AbortSignal,
): Promise<PaiementPremium & { simulation: boolean }> {
  const reponse = await requetePartenaire<{ data?: PaiementPremium; simulation?: boolean }>(
    cheminPaiement(demandeId),
    { signal },
  );

  const paiement = reponse?.data;

  if (
    paiement?.id !== demandeId ||
    !Number.isSafeInteger(paiement.annonce_id) ||
    paiement.annonce_id < 1
  ) {
    throw new Error('Demande Premium introuvable.');
  }

  return { ...paiement, simulation: reponse.simulation === true };
}

export async function confirmerPaiementPremium(
  demandeId: number,
): Promise<PaiementPremium> {
  const reponse = await requetePartenaire<{ data?: PaiementPremium }>(
    cheminPaiement(demandeId),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario: 'carte_test_acceptee' }),
    },
  );

  const paiement = reponse?.data;

  if (
    paiement?.id !== demandeId ||
    paiement.statut_paiement !== 'confirme'
  ) {
    throw new Error('Le serveur n’a pas confirmé le paiement Premium.');
  }

  return paiement;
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

export function libelleDureePremium(forfait: number): string {
  if (forfait === 1) return "7 jours";
  if (forfait === 2) return "15 jours";
  if (forfait === 4) return "1 mois";
  return forfait + " semaines";
}
