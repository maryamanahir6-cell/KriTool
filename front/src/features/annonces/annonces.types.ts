export type TriAnnonce = 'recent' | 'prix_asc' | 'prix_desc';

export interface AnnonceRecherche {
  annonce_id: number;
  objet_id?: number;
  nom: string;
  marque?: string | null;
  modele?: string | null;
  photo?: string | null;
  etat?: string | null;
  caution?: number | string | null;
  prix_par_jour: number | string;
  ville: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  date_dispo_debut?: string | null;
  date_dispo_fin?: string | null;
  livraison_possible?: number | boolean | string | null;
  frais_livraison?: number | string | null;
  categorie_id?: number;
  categorie: string;
  partenaire?: string | null;
  premium?: number | boolean | string | null;
  note_moyenne?: number | string | null;
}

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
