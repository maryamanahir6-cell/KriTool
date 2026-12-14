import { getSessionToken } from "../auth/sessionToken";

export type PeriodeTableauBord = '7j' | '30j' | '12m';

export type IndicateurTableauBord = {
  valeur: number;
  variation_pourcent: number | null;
};

export type PointEvolutionUtilisateursTableauBord = {
  date: string;
  clients: number;
  partenaires: number;
};

export type CategorieRevenuTableauBord = {
  categorie_id: number | null;
  nom: string;
  montant: number;
  pourcentage: number;
};

export type TableauBordAdmin = {
  periode: { cle: PeriodeTableauBord; debut: string; fin: string };
  indicateurs: {
    utilisateurs_inscrits: IndicateurTableauBord;
    partenaires_actifs: IndicateurTableauBord;
    reclamations: IndicateurTableauBord;
    revenus_totaux: IndicateurTableauBord;
  };
  evolution_clients_partenaires: PointEvolutionUtilisateursTableauBord[];
  revenus_par_categorie: CategorieRevenuTableauBord[];
};

const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const chemin = '/admin/tableau-de-bord';
const periodes: PeriodeTableauBord[] = ['7j', '30j', '12m'];
type Objet = Record<string, unknown>;

function objet(value: unknown): Objet {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Objet : {};
}

function nombre(value: unknown, nom: string): number {
  const parsed = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '') ? Number(value) : NaN;
  if (!Number.isFinite(parsed)) throw new Error(`La réponse du serveur contient une valeur invalide pour « ${nom} ».`);
  return parsed;
}

function texte(value: unknown, nom: string): string {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`La réponse du serveur ne contient pas « ${nom} ».`);
  return value;
}

function indicateur(value: unknown, nom: string): IndicateurTableauBord {
  const bloc = objet(value);
  const variation = bloc.variation_pourcent;
  if (variation !== null && typeof variation !== 'number' && typeof variation !== 'string') {
    throw new Error(`La réponse du serveur ne contient pas « ${nom}.variation_pourcent ».`);
  }
  return {
    valeur: nombre(bloc.valeur, `${nom}.valeur`),
    variation_pourcent: variation === null ? null : nombre(variation, `${nom}.variation_pourcent`),
  };
}

function periode(value: unknown): TableauBordAdmin['periode'] {
  const bloc = objet(value);
  const cle = texte(bloc.cle, 'periode.cle');
  if (!periodes.includes(cle as PeriodeTableauBord)) {
    throw new Error('La période renvoyée par le serveur est inconnue.');
  }
  return {
    cle: cle as PeriodeTableauBord,
    debut: texte(bloc.debut, 'periode.debut'),
    fin: texte(bloc.fin, 'periode.fin'),
  };
}

function normaliser(value: unknown): TableauBordAdmin {
  const racine = objet(value);
  const corps = objet(racine.indicateurs).utilisateurs_inscrits !== undefined ? racine : objet(racine.data);
  const indicateurs = objet(corps.indicateurs);
  if (!Array.isArray(corps.evolution_clients_partenaires)) {
    throw new Error('Le serveur doit renvoyer la liste « evolution_clients_partenaires ».');
  }
  if (!Array.isArray(corps.revenus_par_categorie)) {
    throw new Error('Le serveur doit renvoyer la liste « revenus_par_categorie ».');
  }

  return {
    periode: periode(corps.periode),
    indicateurs: {
      utilisateurs_inscrits: indicateur(indicateurs.utilisateurs_inscrits, 'utilisateurs_inscrits'),
      partenaires_actifs: indicateur(indicateurs.partenaires_actifs, 'partenaires_actifs'),
      reclamations: indicateur(indicateurs.reclamations, 'reclamations'),
      revenus_totaux: indicateur(indicateurs.revenus_totaux, 'revenus_totaux'),
    },
    evolution_clients_partenaires: corps.evolution_clients_partenaires.map((point, index) => {
      const ligne = objet(point);
      return {
        date: texte(ligne.date, `evolution_clients_partenaires.${index}.date`),
        clients: nombre(ligne.clients, `evolution_clients_partenaires.${index}.clients`),
        partenaires: nombre(ligne.partenaires, `evolution_clients_partenaires.${index}.partenaires`),
      };
    }),
    revenus_par_categorie: corps.revenus_par_categorie.map((value, index) => {
      const ligne = objet(value);
      const id = ligne.categorie_id;
      if (id !== null && typeof id !== 'number' && typeof id !== 'string') {
        throw new Error(`La catégorie ${index + 1} n’a pas d’identifiant valide.`);
      }
      return {
        categorie_id: id === null ? null : nombre(id, `revenus_par_categorie.${index}.categorie_id`),
        nom: texte(ligne.nom, `revenus_par_categorie.${index}.nom`),
        montant: nombre(ligne.montant, `revenus_par_categorie.${index}.montant`),
        pourcentage: nombre(ligne.pourcentage, `revenus_par_categorie.${index}.pourcentage`),
      };
    }),
  };
}

export async function chargerTableauBord(periodeDemandee: PeriodeTableauBord, signal: AbortSignal) {
  const token = getSessionToken();
  if (!token) throw new Error('Connectez-vous avec un compte administrateur pour consulter le tableau de bord.');

  const response = await fetch(`${base}${chemin}?periode=${periodeDemandee}`, {
    signal,
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const body = objet(data);
    const details = Object.values(objet(body.errors)).flat().find((item): item is string => typeof item === 'string');
    throw new Error(details || String(body.message ?? (
      response.status === 403 ? 'Accès réservé aux administrateurs.'
        : response.status === 404 ? 'Route du tableau de bord introuvable. Le back doit exposer GET /api/admin/tableau-de-bord.'
        : `La requête du tableau de bord a échoué (HTTP ${response.status}).`
    )));
  }
  return normaliser(data);
}
