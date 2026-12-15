import { mockDashboard } from "../demo/mockDashboard";
import { clearOnce, once } from "../../../shared/api/once";
import { getSessionToken } from "../../auth/sessionToken";

const DEMO_DELAY_MS = 250;
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "");
const USE_MOCK_DASHBOARD = import.meta.env.VITE_USE_MOCK_DASHBOARD === "true";

function waitForDemoResponse(signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", cancel);
      resolve();
    }, DEMO_DELAY_MS);

    function cancel() {
      clearTimeout(timer);
      reject(new DOMException("Requête annulée.", "AbortError"));
    }

    if (signal?.aborted) {
      cancel();
      return;
    }

    signal?.addEventListener("abort", cancel, { once: true });
  });
}

function fetchDashboardRequest(token) {
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL n’est pas configurée.");
  }

  return fetch(`${API_BASE_URL}/client/dashboard`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  }).then(async (response) => {
    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error("Le serveur a renvoyé une réponse invalide.");
    }

    if (response.status === 401) {
      throw new Error("Ta session a expiré. Reconnecte-toi.");
    }

    if (!response.ok) {
      throw new Error(
        result.message || "Impossible de charger le tableau de bord.",
      );
    }

    return result;
  });
}

function withAbortSignal(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException("Requête annulée.", "AbortError"));
  }

  return new Promise((resolve, reject) => {
    const cancel = () => {
      signal.removeEventListener("abort", cancel);
      reject(new DOMException("Requête annulée.", "AbortError"));
    };

    signal.addEventListener("abort", cancel, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", cancel);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener("abort", cancel);
        reject(error);
      },
    );
  });
}

export function fetchDashboardData({ signal } = {}) {
  if (USE_MOCK_DASHBOARD) {
    return waitForDemoResponse(signal).then(() => mockDashboard);
  }

  const token = getSessionToken();
  if (!token) {
    return Promise.reject(
      new Error("Connecte-toi pour accéder au tableau de bord."),
    );
  }

  return withAbortSignal(
    once(`dashboard:${token}`, () => fetchDashboardRequest(token)),
    signal,
  );
}

export async function annulerReservation(id) {
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL n’est pas configurée.");
  }

  const token = getSessionToken();
  if (!token) {
    throw new Error("Connecte-toi pour annuler cette réservation.");
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/reservations/${encodeURIComponent(id)}/annuler`,
      {
        method: "PATCH",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      },
    );

    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error("Le serveur a renvoyé une réponse invalide.");
    }

    if (response.status === 401) {
      throw new Error("Ta session a expiré. Reconnecte-toi.");
    }

    if (!response.ok) {
      const error = new Error(
        result?.message || "Impossible d’annuler cette réservation.",
      );
      error.status = response.status;
      throw error;
    }

    return result;
  } finally {
    clearOnce(`dashboard:${token}`);
  }
}

async function patchNotificationRead(path) {
  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL n’est pas configurée.");
  }

  const token = getSessionToken();
  if (!token) {
    throw new Error("Connecte-toi pour modifier tes notifications.");
  }

  const response = await fetch(`${API_BASE_URL}/notifications/${path}`, {
    method: "PATCH",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Le serveur a renvoyé une réponse invalide.");
  }

  if (response.status === 401) {
    throw new Error("Ta session a expiré. Reconnecte-toi.");
  }

  if (!response.ok) {
    throw new Error(
      result?.message || "Impossible de modifier la notification.",
    );
  }

  clearOnce(`dashboard:${token}`);
  return result;
}

export async function markNotificationRead(id) {
  return patchNotificationRead(`${encodeURIComponent(id)}/lire`);
}

export async function markAllNotificationsRead() {
  return patchNotificationRead("lire-toutes");
}

export async function chargerPaiementReservation(id, token, { signal, cle } = {}) {
  const response = await fetch(`${API_BASE_URL || "/api"}/client/reservations/${encodeURIComponent(id)}/paiement`, {
    method: cle ? "POST" : "GET",
    signal,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(cle ? { "Content-Type": "application/json" } : {}),
    },
    ...(cle ? { body: JSON.stringify({ cle_idempotence: cle }) } : {}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Impossible de charger le paiement.");
  return data;
}
