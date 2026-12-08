import { requetePartenaire } from '../annonces/annonces.api';

export type StatutDemande = 'en_attente' | 'confirmee' | 'refusee' | 'annulee' | 'en_cours' | 'terminee';

export type DemandeRecue = {
  id: number;
  reference: string;
  equipement_nom: string;
  client_surnom: string;
  date_debut: string;
  date_fin: string;
  statut: StatutDemande;
  mode_remise?: 'livraison' | 'retrait' | null;
  montant_total?: number | null;
  caution?: number | null;
  motif_refus?: string | null;
};

export type FicheClient = {
  surnom: string;
  note_moyenne: number | null;
  avis: { id: number; auteur: string; note: number; commentaire: string }[];
  equipements_loues: {
    id: number;
    nom: string;
    url_fiche?: string | null;
    informations_dossier?: string | null;
  }[];
};

export type ActionVerifiee = 'accepter' | 'voir_fiche_client';

const collection = '/partenaire/demandes';
const chemin = (id: string) => `${collection}/${encodeURIComponent(id)}`;

async function lire<T>(path: string, signal?: AbortSignal) {
  const reponse = await requetePartenaire<{ data?: T }>(path, { signal });
  if (reponse?.data == null) throw new Error('La réponse du serveur est incomplète.');
  return reponse.data;
}

async function envoyer<T>(path: string, valeurs: object) {
  const reponse = await requetePartenaire<{ data?: T }>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(valeurs),
  });
  if (reponse?.data == null) throw new Error('La réponse du serveur est incomplète. Actualisez le dossier.');
  return reponse.data;
}

export const listerDemandes = (signal: AbortSignal) => lire<DemandeRecue[]>(collection, signal);
export const lireDemande = (id: string, signal: AbortSignal) => lire<DemandeRecue>(chemin(id), signal);

export const demanderCode = (id: string, action: ActionVerifiee) =>
  envoyer<{ verification_id: string }>(`${chemin(id)}/verification`, { action });

export const accepterDemande = (id: string, verification_id: string, code: string) =>
  envoyer<DemandeRecue>(`${chemin(id)}/accepter`, { verification_id, code });

export const refuserDemande = (id: string, motif: string) =>
  envoyer<DemandeRecue>(`${chemin(id)}/refuser`, { motif });

export const consulterFicheClient = (id: string, verification_id: string, code: string) =>
  envoyer<FicheClient>(`${chemin(id)}/client/verifier`, { verification_id, code });
