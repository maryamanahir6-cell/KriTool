export type TriAnnonce = 'recent' | 'prix_asc' | 'prix_desc';

export type AnnonceRecherche = {
  annonce_id: number;
  objet_id: number;
  nom: string;
  description?: string | null;
  photo: string | null;
  photos?: string[] | null;
  marque?: string | null;
  modele?: string | null;
  etat?: string | null;
  quantite?: number | string | null;
  caution: number | string;
  valeur?: number | string | null;
  categorie_id: number;
  categorie: string;
  prix_par_jour: number | string;
  ville: string;
  latitude: number | string | null;
  longitude: number | string | null;
  date_dispo_debut: string;
  date_dispo_fin: string;
  livraison_possible: boolean | number | string;
  frais_livraison: number | string;
  partenaire_id: number;
  partenaire: string | null;
  premium: boolean | number | string;
  note_moyenne: number | string | null;
  note_partenaire_moyenne?: number | string | null;
};

export interface RechercheFiltres {
  q: string;
  ville: string;
  categorieId: string;
  prixMax: string;
  tri: TriAnnonce;
  page: number;
}

export interface PaginationRecherche {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}
