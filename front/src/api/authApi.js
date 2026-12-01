const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export async function requestLoginCode({ email, password }) {
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL n’est pas configurée.");
  }

  const response = await fetch(`${API_BASE_URL}/connexion`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      mot_de_passe: password,
    }),
  });

  const result = await response.json();

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Adresse e-mail ou mot de passe incorrect.");
    }

    if (response.status === 422) {
      throw new Error("Vérifie les informations saisies.");
    }

    if (response.status === 429) {
      throw new Error("Trop de tentatives. Réessaie plus tard.");
    }

    throw new Error("La connexion est momentanément indisponible.");
  }

  return result;
}
