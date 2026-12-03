import { mockDashboard } from "../data/mockDashboard";

const DEMO_DELAY_MS = 250;
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "");
const USE_MOCK_DASHBOARD =
  import.meta.env.VITE_USE_MOCK_DASHBOARD === "true";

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

export async function fetchDashboardData({ signal } = {}) {
  if (USE_MOCK_DASHBOARD) {
    await waitForDemoResponse(signal);
    return mockDashboard;
  }

  if (!API_BASE_URL) {
    throw new Error("VITE_API_BASE_URL n’est pas configurée.");
  }

  const token = localStorage.getItem("token");
  if (!token) {
    throw new Error("Connecte-toi pour accéder au tableau de bord.");
  }

  const response = await fetch(`${API_BASE_URL}/client/dashboard`, {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    signal,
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
    throw new Error(result.message || "Impossible de charger le tableau de bord.");
  }

  return result;
}

export async function markAllNotificationsRead() {
  const token = localStorage.getItem("token");
  if (!API_BASE_URL || !token) return false;

  const response = await fetch(`${API_BASE_URL}/client/notifications/read-all`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  return response.ok;
}

export async function markNotificationRead(notificationId) {
  const token = localStorage.getItem("token");
  if (!API_BASE_URL || !token) return false;

  const response = await fetch(
    `${API_BASE_URL}/client/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: "PATCH",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    },
  );
  return response.ok;
}

// Retours prévus d'un mois donné ("YYYY-MM") pour le calendrier du dashboard
export async function fetchReturnCalendar(month, { signal } = {}) {
  if (USE_MOCK_DASHBOARD) {
    await waitForDemoResponse(signal);
    return (mockDashboard.activeRentals ?? []).filter((r) =>
      String(r.returnDate ?? "").startsWith(month),
    );
  }

  const token = localStorage.getItem("token");
  if (!API_BASE_URL || !token) return [];

  const response = await fetch(
    `${API_BASE_URL}/client/calendrier-retours?mois=${encodeURIComponent(month)}`,
    {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      signal,
    },
  );

  if (response.status === 401) {
    throw new Error("Ta session a expiré. Reconnecte-toi.");
  }
  if (!response.ok) {
    throw new Error("Impossible de charger le calendrier des retours.");
  }

  const result = await response.json();
  return Array.isArray(result?.retours) ? result.retours : [];
}
