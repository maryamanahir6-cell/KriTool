import { getSessionToken } from "../auth/sessionToken";

const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
  /\/+$/,
  "",
);

export type AvisPartenaire = {
  auteur: string;
  note: number;
  commentaire: string;
  date_publication: string | null;
};

export type ProfilPublicPartenaire = {
  id: number;
  nom_affiche: string;
  surnom: string;
  ville: string;
  note_moyenne: number | null;
  nombre_avis: number;
  avis: AvisPartenaire[];
  abonne: boolean;
};

export async function chargerProfilPublicPartenaire(
  partenaireId: number,
  signal?: AbortSignal,
): Promise<ProfilPublicPartenaire> {
  const token = getSessionToken();
  const response = await fetch(
    `${apiBase}/partenaires/${partenaireId}/profil`,
    {
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal,
    },
  );
  const result: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      result && typeof result === "object" && "message" in result
        ? String(result.message)
        : `Impossible de charger le profil (HTTP ${response.status}).`;
    throw new Error(message);
  }

  if (!estProfilPublicPartenaire(result)) {
    throw new Error("La réponse du profil partenaire est invalide.");
  }

  return {
    id: result.profil.id,
    nom_affiche: result.profil.nom_affiche,
    surnom: result.profil.surnom,
    ville: result.profil.ville,
    note_moyenne: result.evaluation.note_moyenne,
    nombre_avis: result.evaluation.nombre_avis,
    avis: result.evaluation.avis,
    abonne: result.abonne,
  };
}

export async function modifierAbonnementPartenaire(
  partenaireId: number,
  abonne: boolean,
): Promise<void> {
  const token = getSessionToken();
  if (!token) throw new Error("Connectez-vous pour suivre un partenaire.");

  const response = await fetch(
    `${apiBase}/partenaires/${partenaireId}/abonnement`,
    {
      method: abonne ? "DELETE" : "PUT",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    },
  );
  const result: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      result && typeof result === "object" && "message" in result
        ? String(result.message)
        : `Impossible de modifier l’abonnement (HTTP ${response.status}).`;
    throw new Error(message);
  }
}

function estProfilPublicPartenaire(
  value: unknown,
): value is {
  profil: {
    id: number;
    nom_affiche: string;
    surnom: string;
    ville: string;
  };
  evaluation: {
    note_moyenne: number | null;
    nombre_avis: number;
    avis: AvisPartenaire[];
  };
  abonne: boolean;
} {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  if (!data.profil || typeof data.profil !== "object") return false;
  if (!data.evaluation || typeof data.evaluation !== "object") return false;

  const profil = data.profil as Record<string, unknown>;
  const evaluation = data.evaluation as Record<string, unknown>;

  return (
    typeof profil.id === "number" &&
    typeof profil.nom_affiche === "string" &&
    typeof profil.surnom === "string" &&
    typeof profil.ville === "string" &&
    (evaluation.note_moyenne === null ||
      typeof evaluation.note_moyenne === "number") &&
    typeof evaluation.nombre_avis === "number" &&
    Array.isArray(evaluation.avis) &&
    evaluation.avis.every((avis) => {
      if (!avis || typeof avis !== "object") return false;
      const item = avis as Record<string, unknown>;
      return (
        typeof item.auteur === "string" &&
        typeof item.note === "number" &&
        typeof item.commentaire === "string" &&
        (item.date_publication === null ||
          typeof item.date_publication === "string")
      );
    }) &&
    typeof data.abonne === "boolean"
  );
}
