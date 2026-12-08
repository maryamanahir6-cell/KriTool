export type TriAnnonce = 'recent' | 'prix_asc' | 'prix_desc';

export type AnnonceRecherche = {
  annonce_id: number;
  objet_id: number;
  nom: string;
  description?: string | null;
  photo: string | null;
  marque: string | null;
  modele: string | null;
  etat: string;
  quantite?: number;
  caution: number;
  valeur?: number | null;
  categorie_id: number;
  categorie: string;
  prix_par_jour: number;
  ville: string;
  latitude: number | null;
  longitude: number | null;
  date_dispo_debut: string;
  date_dispo_fin: string;
  livraison_possible: boolean | number;
  frais_livraison: number;
  partenaire_id: number;
  partenaire: string;
  premium: boolean | number;
  note_moyenne: number | null;
};