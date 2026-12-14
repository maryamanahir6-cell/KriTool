import { once } from "../../../shared/api/once";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
  /\/+$/,
  "",
);

function profileKey(token) {
  return `profile:${token}`;
}

export function fetchProfile(token) {
  return once(
    profileKey(token),
    async () => {
      const response = await fetch(`${API_BASE_URL}/profile`, {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw Object.assign(new Error("Profil indisponible."), {
          status: response.status,
        });
      }

      const body = await response.json();
      return body.user ?? body.utilisateur ?? body.data ?? body;
    },
    Number.POSITIVE_INFINITY,
  );
}

export function cacheProfile(token, profile) {
  return once(
    profileKey(token),
    () => profile,
    Number.POSITIVE_INFINITY,
  );
}

async function updateProfile(token, path, values) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "PATCH",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(values),
  });
  const body = await response.json();

  if (!response.ok) {
    const validationMessage = Object.values(body.errors ?? {})
      .flat()
      .find((message) => typeof message === "string");
    throw new Error(
      body.message || validationMessage || "La modification a échoué.",
    );
  }

  const profile = body.user ?? body.utilisateur ?? body.data;
  if (!profile || typeof profile.role !== "string") {
    throw new Error("Le serveur a renvoyé un profil invalide.");
  }
  return profile;
}

export function activatePartnerWorkspace(token, surnom) {
  return updateProfile(token, "/profile/partenaire", { surnom });
}

export function activateClientWorkspace(token, surnom) {
  return updateProfile(token, "/profile/client", { surnom });
}

export function switchWorkspaceRole(token, role) {
  return updateProfile(token, "/profile/role", { role });
}

export async function fetchClientProfile(token) {
  const response = await fetch(`${API_BASE_URL}/client/profile`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  const body = await response.json();

  if (!response.ok) {
    throw new Error(body.message || "Profil client indisponible.");
  }

  return body.profil ?? body;
}

export async function updateClientProfile(token, values) {
  const response = await fetch(`${API_BASE_URL}/client/profile`, {
    method: "PATCH",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(values),
  });
  const body = await response.json();

  if (!response.ok) {
    const validationMessage = Object.values(body.errors ?? {})
      .flat()
      .find((message) => typeof message === "string");
    throw new Error(
      body.message || validationMessage || "La modification du profil a échoué.",
    );
  }

  return body.profil ?? body;
}
