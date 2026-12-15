export type TypeReclamation =
  | 'objet_endommage'
  | 'objet_non_conforme'
  | 'retard'
  | 'non_livraison'
  | 'objet_non_rendu'
  | 'comportement'
  | 'paiement'
  | 'autre';

export type StatutReclamation = 'en_cours' | 'resolue';

/** Libellés alignés sur l'enum `reclamations.type` du back. */
export const typesReclamation: Record<TypeReclamation, string> = {
  objet_endommage: 'Objet endommagé',
  objet_non_conforme: 'Objet non conforme',
  retard: 'Retard',
  non_livraison: 'Livraison non effectuée',
  objet_non_rendu: 'Objet non rendu',
  comportement: 'Comportement',
  paiement: 'Paiement ou caution',
  autre: 'Autre',
};

export const statutsReclamation: Record<StatutReclamation, string> = {
  en_cours: 'En cours',
  resolue: 'Résolue',
};

export type Reclamation = {
  id: number;
  reference: string;
  reservation_id: number;
  reservation_reference: string;
  objet_nom: string;
  type: TypeReclamation;
  type_libelle: string;
  sujet: string;
  description: string;
  a_piece_jointe: boolean;
  statut: StatutReclamation;
  cible_surnom: string;
  created_at: string;
  resolue_at: string | null;
};

export type DecisionReclamation = 'acceptee' | 'refusee';

export type ReclamationAdmin = Reclamation & {
  decision: DecisionReclamation | null;
  auteur_surnom: string;
  auteur_email: string;
  cible_email: string;
  cible_role: 'client' | 'partenaire' | 'admin';
};

export type PageReclamationsAdmin = {
  data: ReclamationAdmin[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
};

export type CompteAvecReclamations = {
  compte_id: number;
  surnom: string;
  email: string;
  ville: string;
  role: 'client' | 'partenaire' | 'admin';
  statut_compte: 'actif' | 'suspendu';
  nombre: number;
  en_cours: number;
  derniere_reclamation: string | null;
  dernier_motif: string | null;
  seuil_atteint: boolean;
};

export type CompteursReclamationsAdmin = {
  seuil_suspension: number;
  total_en_cours: number;
  comptes: CompteAvecReclamations[];
};

/** Dossier (réservation) sur lequel l'utilisateur peut encore réclamer. */
export type DossierReclamable = {
  id: number;
  reference: string;
  objet_nom: string;
  statut: 'confirmee' | 'terminee' | 'annulee';
  date_debut: string;
  date_fin: string;
  mon_role: 'client' | 'partenaire';
  autre_partie: string;
};

export type NouvelleReclamation = {
  reservation_id: number;
  type: TypeReclamation;
  sujet: string;
  description: string;
  piece_jointe?: File | null;
};

export const LIMITES_RECLAMATION = {
  sujetMax: 150,
  descriptionMin: 20,
  descriptionMax: 2000,
  pieceJointeOctets: 5 * 1024 * 1024,
  pieceJointeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
} as const;
