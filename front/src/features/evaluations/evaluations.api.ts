import type {
  EvaluationForm,
  EvaluationSubmission,
} from "./evaluations.types";

const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
  /\/+$/,
  "",
);

interface ApiResponse<T> {
  evaluation?: T;
  message?: string;
  errors?: Record<string, string[]>;
}

async function requete<T>(
  token: string,
  method: "GET" | "POST",
  body?: EvaluationSubmission,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${apiBase}/evaluations/${encodeURIComponent(token)}`, {
      method,
      signal,
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === "AbortError") {
      throw cause;
    }

    throw new Error("Impossible de joindre le serveur. Vérifiez votre connexion.");
  }

  const data = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok) {
    const errors = data?.errors ? Object.values(data.errors).flat() : [];
    throw new Error(
      errors.join(" ") ||
        data?.message ||
        `La requête a échoué (HTTP ${response.status}).`,
    );
  }

  if (!data) {
    throw new Error("Le serveur a renvoyé une réponse invalide.");
  }

  return data as T;
}

export async function chargerEvaluation(
  token: string,
  signal?: AbortSignal,
): Promise<EvaluationForm> {
  const data = await requete<{ evaluation: EvaluationForm }>(
    token,
    "GET",
    undefined,
    signal,
  );
  const evaluation = data.evaluation;

  if (
    !evaluation ||
    !Array.isArray(evaluation.criteres) ||
    !["open", "submitted"].includes(evaluation.state)
  ) {
    throw new Error("Le formulaire reçu est invalide.");
  }

  return evaluation;
}

export function envoyerEvaluation(
  token: string,
  values: EvaluationSubmission,
): Promise<{ message: string }> {
  return requete(token, "POST", values);
}