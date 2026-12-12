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
