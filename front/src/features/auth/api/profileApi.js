import { once } from "../../../shared/api/once";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
  /\/+$/,
  "",
);
const clientProfileErrorMessages = {
  CODE_EXPIRE: "Le code a expiré. Demandez-en un nouveau.",
  CODE_INCORRECT: "Le code saisi est incorrect.",
  CODE_TENTATIVES_MAX: "Trop de tentatives. Demandez un nouveau code.",
  PROFIL_ACCES_EXPIRE: "L’autorisation a expiré. Vérifiez votre compte à nouveau.",
  SERVICE_INDISPONIBLE: "Le service est momentanément indisponible. Réessayez.",
  VERIFICATION_NECESSAIRE: "Vérifiez votre compte pour accéder à votre profil.",
};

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
    throw Object.assign(
      new Error(body.message || validationMessage || "La modification a échoué."),
      { code: body.code, verificationRole: body.role_verification },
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

async function clientProfileRequest(token, path, init = {}, profileToken) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(profileToken ? { "X-Profil-Token": profileToken } : {}),
      ...init.headers,
    },
  });
  const body = await response.json().catch(() => null);

  if (!body) {
    throw new Error("Le serveur a renvoyé une réponse invalide.");
  }

  if (!response.ok) {
    const validationMessage = Object.values(body.errors ?? {})
      .flat()
      .find((message) => typeof message === "string");
    throw Object.assign(
      new Error(
        body.message ||
          validationMessage ||
          clientProfileErrorMessages[body.code] ||
          "La vérification du compte a échoué.",
      ),
      { status: response.status, code: body.code, attempts: body.attempts, max_attempts: body.max_attempts },
    );
  }

  return body;
}

export async function getClientProfileVerification(token) {
  const body = await clientProfileRequest(
    token,
    "/client/profile/verification",
  );
  if (typeof body.verifie !== "boolean") {
    throw new Error("Le statut de vérification du profil est invalide.");
  }
  return body.verifie;
}

export function sendClientProfileCode(token) {
  return clientProfileRequest(token, "/client/profile/envoyer-code", {
    method: "POST",
  });
}

export function verifyClientProfileCode(token, code) {
  return clientProfileRequest(token, "/client/profile/verifier-code", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
}

export function envoyerCodeChangementEspace(token, role) {
  if (role === "client") return sendClientProfileCode(token);
  return clientProfileRequest(token, "/partenaire/profil/envoyer-code", { method: "POST" });
}

export function verifierCodeChangementEspace(token, role, code) {
  if (role === "client") return verifyClientProfileCode(token, code);
  return clientProfileRequest(token, "/partenaire/profil/verifier-code", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
}

export function authorizeClientProfile(token) {
  return clientProfileRequest(token, "/client/profile/autoriser", {
    method: "POST",
  });
}

export async function fetchClientProfile(token, profileToken) {
  const body = await clientProfileRequest(
    token,
    "/client/profile",
    {},
    profileToken,
  );
  return body.profil ?? body;
}

export async function updateClientProfile(token, values, profileToken) {
  const body = await clientProfileRequest(
    token,
    "/client/profile",
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    },
    profileToken,
  );
  return body.profil ?? body;
}
