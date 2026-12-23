import { resoudreMediaPublic } from '../../shared/api/publicMedia';
import type { HorlogeServeur } from '../auth/components/CodeEmailCard';
import { chargerAnnoncesPartenaire, requetePartenaire } from '../annonces/annonces.api';

export type StatutDemande =
  | 'en_attente'
  | 'confirmee'
  | 'refusee'
  | 'annulee'
  | 'en_cours'
  | 'terminee'
  | 'expiree';

export type DemandeRecue = {
  id: number;
  reference: string;
  equipement_nom: string;
  photo_url?: string | null;
  annonce_id?: number | string;
  objet_id?: number | string;
  client_surnom: string;
  date_debut: string;
  date_fin: string;
  statut: StatutDemande;
  mode_recuperation?: string | null;
  mode_retour?: string | null;
  mode_paiement?: string | null;
  livraison_aller?: boolean | number | string | null;
  livraison_retour?: boolean | number | string | null;
  prix_par_jour?: number | string | null;
  prix_total?: number | string | null;
  frais_livraison?: number | string | null;
  caution_montant?: number | string | null;
  mode_remise?: 'livraison' | 'retrait' | null;
  montant_total?: number | string | null;
  caution?: number | string | null;
  motif_refus?: string | null;
  date_limite_reponse?: string | null;
  temps_restant_secondes?: number | null;
};

type DemandeApi = Omit<DemandeRecue, 'equipement_nom' | 'reference'> & {
  equipement_nom?: string;
  objet_nom?: string;
  photo_objet?: string | null;
  reference?: string;
  total_a_payer?: number | string | null;
};

type DemandeHistoriqueApi = {
  id: number;
  date_debut: string;
  date_fin: string;
  statut: StatutDemande;
  prix_total: number | string | null;
  nom_objet: string;
  photo_objet?: string | null;
  surnom_client: string | null;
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
  annonce_id?: number | null;
  objet_id?: number | null;
  nom?: string | null;
  objet_nom?: string | null;
  photo_url?: string | null;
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

function urlPhoto(valeur?: string | null): string | null {
  return resoudreMediaPublic(valeur) ?? null;
}

function normaliserDemande(demande: DemandeApi): DemandeRecue {
  if (demande?.id == null || !demande.statut) {
    throw new Error('Le serveur a renvoyé une demande incomplète.');
  }

  return {
    ...demande,
    photo_url: urlPhoto(demande.photo_url ?? demande.photo_objet),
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

  const liste = demandes.map(normaliserDemande);
  if (!liste.some(d => !d.photo_url && (d.annonce_id != null || d.objet_id != null))) return liste;

  const annonces = await chargerAnnoncesPartenaire(signal).catch(() => []);
  const parAnnonce = new Map(annonces.map(a => [String(a.annonce_id), a.photo_url]));
  const parObjet = new Map(annonces.map(a => [String(a.objet_id), a.photo_url]));
  return liste.map(d => ({
    ...d,
    photo_url: d.photo_url ?? parAnnonce.get(String(d.annonce_id)) ?? parObjet.get(String(d.objet_id)) ?? null,
  }));
}

export async function listerHistoriqueDemandes(signal: AbortSignal) {
  const reponse = await lire<{ demandes: DemandeHistoriqueApi[] }>(
    `${collection}/historique`,
    { signal },
  );

  if (!Array.isArray(reponse?.demandes)) {
    throw new Error('La liste de l’historique reçue est invalide.');
  }

  return reponse.demandes.map(demande => normaliserDemande({
    ...demande,
    reference: `RES-${demande.id}`,
    equipement_nom: demande.nom_objet,
    client_surnom: demande.surnom_client ?? 'Client',
    montant_total: demande.prix_total,
  }));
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
  envoyer<HorlogeServeur>(
    `${chemin(id)}/envoyer-code`,
    'POST',
  );

export const statutVerification2fa = (id: string) =>
  lire<{ verifie: boolean }>(`${chemin(id)}/verification`);

export const verifierCodeSession = (id: string, code: string) =>
  envoyer<void>(`${chemin(id)}/verifier-code`, 'POST', { code });

export const accepterDemande = (id: string) =>
  envoyer<void>(`${chemin(id)}/accepter`, 'POST');

export const refuserDemande = (id: string, motif_refus: string) =>
  envoyer<void>(`${chemin(id)}/refuser`, 'PATCH', { motif_refus });

export const demanderCodeFicheClient = (id: string) =>
  envoyer<HorlogeServeur>(`${chemin(id)}/client/envoyer-code`, 'POST');

export async function consulterFicheClient(id: string, code?: string) {
  const client = `${chemin(id)}/client`;

  type JetonFiche = { fiche_client_token?: string };
  const verification = donnees(
    await envoyer<Enveloppe<JetonFiche> | JetonFiche>(
      client + (code ? '/verifier-code' : '/autoriser'),
      'POST',
      code ? { code } : undefined,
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
    photo?: string | null;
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
      photo_url: urlPhoto(location.photo),
      informations_dossier: location.description,
    })),
  };
}
