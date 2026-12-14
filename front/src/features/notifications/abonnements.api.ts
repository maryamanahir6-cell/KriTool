import { getSessionToken } from "../auth/sessionToken";

const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
  /\/+$/,
  "",
);

async function requeteAbonnementObjet(
  annonceId: number,
  method: "GET" | "PUT" | "DELETE",
): Promise<boolean> {
  const token = getSessionToken();
  if (!token && method !== "GET") {
    throw new Error("Connectez-vous pour recevoir les notifications de cet objet.");
  }
  if (!token) return false;

  const response = await fetch(
    `${apiBase}/annonces/${annonceId}/abonnement`,
    {
      method,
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
  if (!result || typeof result !== "object" || !("abonne" in result)) {
    throw new Error("La réponse de l’abonnement est invalide.");
  }
  if (typeof result.abonne !== "boolean") {
    throw new Error("La réponse de l’abonnement est invalide.");
  }

  return result.abonne;
}

export async function verifierAbonnementObjet(annonceId: number) {
  return requeteAbonnementObjet(annonceId, "GET");
}

export async function activerAbonnementObjet(annonceId: number) {
  await requeteAbonnementObjet(annonceId, "PUT");
}

export async function desactiverAbonnementObjet(annonceId: number) {
  await requeteAbonnementObjet(annonceId, "DELETE");
}
