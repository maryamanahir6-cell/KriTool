import { requetePartenaire } from '../annonces/annonces.api';

export type StatutDemande =
  | 'en_attente'
  | 'confirmee'
  | 'refusee'
  | 'expiree'
  | 'annulee'
  | 'en_cours'
  | 'terminee';

export type DemandeRecue = {
  id: number;
  reference: string;
  equipement_nom: string;
  client_surnom: string;
  date_debut: string;
  date_fin: string;
  statut: StatutDemande;
  quantite?: number | null;
  mode_remise?: 'livraison' | 'retrait' | null;
  montant_total?: number | string | null;
  caution?: number | string | null;
  motif_refus?: string | null;
  date_limite_reponse?: string | null;
  temps_restant_secondes?: number;
};

type DemandeApi = Omit<DemandeRecue, 'equipement_nom' | 'reference'> & {
  equipement_nom?: string;
  objet_nom?: string;
  reference?: string;
  total_a_payer?: number | string | null;
};

type AvisClient = {
  note_personne: number | string;
  commentaire: string | null;
  date_reponse: string | null;
};

export type FicheClient = {
  surnom: string;
  note_moyenne?: number | string | null;
  nombre_avis?: number | null;
  avis?: AvisClient[] | null;
  message?: string;
};

export type LocationClient = {
  id: number;
  nom?: string | null;
  objet_nom?: string | null;
  date_debut?: string | null;
  date_fin?: string | null;
  url_fiche?: string | null;
  informations_dossier?: string | null;
};

export type ActionVerifiee = 'session';

type Enveloppe<T> = { data: T; message?: string };

const collection = '/partenaire/demandes';
const chemin = (id: string) => `${collection}/${encodeURIComponent(id)}`;

function donnees<T>(reponse: Enveloppe<T> | T): T {
  if (reponse == null) {
    throw new Error('La réponse du serveur est incomplète.');
  }

  return typeof reponse === 'object' && 'data' in reponse
    ? reponse.data
    : reponse;
}

function normaliserDemande(demande: DemandeApi): DemandeRecue {
  if (demande?.id == null || !demande.statut) {
    throw new Error('Le serveur a renvoyé une demande incomplète.');
  }

  return {
    ...demande,
    reference: demande.reference ?? `RES-${demande.id}`,
    equipement_nom: demande.equipement_nom ?? demande.objet_nom ?? 'Équipement',
    montant_total: demande.total_a_payer ?? demande.montant_total,
  };
}

async function lire<T>(path: string, options?: RequestInit) {
  return donnees(await requetePartenaire<Enveloppe<T> | T>(path, options));
}

async function envoyer<T>(
  path: string,
  method: 'POST' | 'PATCH',
  valeurs?: object,
) {
  return requetePartenaire<T>(path, valeurs === undefined ? { method } : {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(valeurs),
  });
}

export async function listerDemandes(signal: AbortSignal) {
  const demandes = await lire<DemandeApi[]>(collection, { signal });

  if (!Array.isArray(demandes)) {
    throw new Error('La liste des demandes reçue est invalide.');
  }

  return demandes.map(normaliserDemande);
}

export async function lireDemande(id: string, signal: AbortSignal) {
  const dossier = await lire<{
    reference: string;
    reservation: Omit<DemandeApi, 'reference' | 'client_surnom'>;
    client: { surnom: string } | null;
  }>(chemin(id), { signal });

  return normaliserDemande({
    ...dossier.reservation,
    reference: dossier.reference,
    client_surnom: dossier.client?.surnom ?? 'Client',
  });
}

export const demanderCode = (id: string, _action: ActionVerifiee) =>
  envoyer<void>(`${chemin(id)}/envoyer-code`, 'POST');

export const statutVerification2fa = (id: string) =>
  lire<{ verifie: boolean }>(`${chemin(id)}/verification`);

export const verifierCodeSession = (id: string, code: string) =>
  envoyer<void>(`${chemin(id)}/verifier-code`, 'POST', { code });

export const accepterDemande = (id: string) =>
  envoyer<void>(`${chemin(id)}/accepter`, 'POST');

export const refuserDemande = (id: string, motif_refus: string) =>
  envoyer<void>(`${chemin(id)}/refuser`, 'PATCH', { motif_refus });

export async function consulterFicheClient(id: string) {
  const client = `${chemin(id)}/client`;

  type JetonFiche = { fiche_client_token?: string };
  const verification = donnees(
    await envoyer<Enveloppe<JetonFiche> | JetonFiche>(
      `${client}/autoriser`,
      'POST',
    ),
  );

  if (
    typeof verification?.fiche_client_token !== 'string' ||
    !verification.fiche_client_token.trim()
  ) {
    throw new Error(
      'Le serveur n’a pas fourni le jeton de consultation.',
    );
  }

  const options = {
    headers: { 'X-Fiche-Client-Token': verification.fiche_client_token },
  };

  type LocationApi = Omit<LocationClient, 'id'> & {
    reservation_id: number;
    description?: string | null;
  };

  const [reponseFiche, reponseHistorique] = await Promise.all([
    lire<{ client: FicheClient; message: string | null }>(client, options),
    lire<{ historique: LocationApi[] }>(`${client}/historique`, options),
  ]);

  const fiche = reponseFiche.client;

  if (typeof fiche?.surnom !== 'string' || !Array.isArray(reponseHistorique.historique)) {
    throw new Error('La réponse de la fiche client est incomplète.');
  }

  return {
    ...fiche,
    message: reponseFiche.message ?? undefined,
    historique: reponseHistorique.historique.map(location => ({
      ...location,
      id: location.reservation_id,
      informations_dossier: location.description,
    })),
  };
}