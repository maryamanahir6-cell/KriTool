import { requetePartenaire } from '../../features/annonces/annonces.api';

export type Periode = { filtre: 'aujourd_hui' } |
  { filtre: 'personnalise'; date_debut: string; date_fin: string };

export type Statistiques = {
  annonces_actives: number;
  demandes_en_attente: number;
  locations_terminees: number;
};

export type AnnonceClassee = {
  annonce_id: number;
  nom: string;
  locations_terminees: number;
};

export type Activite = {
  classement: AnnonceClassee[];
  jours: string[];
  series: { annonce_id: number; valeurs: number[] }[];
};

const base = '/partenaire/tableau-bord';
const compte = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;

export async function chargerTableau(periode: Periode, signal: AbortSignal) {
  const query = new URLSearchParams(periode).toString();
  const [statistiques, activite] = await Promise.all([
    requetePartenaire<Statistiques>(base + '/statistiques?' + query, { signal }),
    requetePartenaire<Activite>(base + '/activite?' + query, { signal }),
  ]);
  if (!statistiques || ![statistiques.annonces_actives, statistiques.demandes_en_attente,
    statistiques.locations_terminees].every(compte)) throw new Error('Statistiques invalides');

  if (!activite || !Array.isArray(activite.jours) || !Array.isArray(activite.classement)
    || !Array.isArray(activite.series)
    || !activite.jours.every(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
    || !activite.classement.every(a => a && compte(a.annonce_id) && typeof a.nom === 'string' && compte(a.locations_terminees))
    || activite.series.length !== Math.min(3, activite.classement.length)
    || !activite.series.every((s, i) => s && s.annonce_id === activite.classement[i].annonce_id &&
      Array.isArray(s.valeurs) && s.valeurs.length === activite.jours.length && s.valeurs.every(compte))) {
    throw new Error('Activité invalide');
  }
  return { statistiques, activite };
}
