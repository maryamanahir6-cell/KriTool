const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");
const cacheDurationMs = 5 * 60 * 1000;
const cache = new Map();
const requests = new Map();

function readStored(path) {
  try {
    const stored = JSON.parse(sessionStorage.getItem(`kritool.catalog.${path}`));
    if (stored && stored.expiresAt > Date.now() && Array.isArray(stored.data)) {
      return stored.data;
    }
    sessionStorage.removeItem(`kritool.catalog.${path}`);
  } catch {
    return null;
  }
  return null;
}

export function getCachedPublicList(path) {
  const cached = cache.get(path);
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const stored = readStored(path);
  if (stored) {
    cache.set(path, { data: stored, expiresAt: Date.now() + cacheDurationMs });
    return stored;
  }

  cache.delete(path);
  return null;
}

export function fetchPublicList(path) {
  const cached = getCachedPublicList(path);
  if (cached) return Promise.resolve(cached);

  const pending = requests.get(path);
  if (pending) return pending;

  const request = fetch(`${apiBase}${path}`, {
    headers: { Accept: "application/json" },
  }).then(async (response) => {
    if (!response.ok) throw new Error(`Erreur HTTP ${response.status}.`);
    if (!(response.headers.get("content-type") || "").includes("json")) {
      throw new Error("La réponse du serveur n’est pas au format JSON.");
    }

    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Réponse API invalide.");

    const expiresAt = Date.now() + cacheDurationMs;
    cache.set(path, { data, expiresAt });
    try {
      sessionStorage.setItem(
        `kritool.catalog.${path}`,
        JSON.stringify({ data, expiresAt }),
      );
    } catch {
      // The in-memory cache remains available if browser storage is disabled.
    }
    return data;
  }).finally(() => requests.delete(path));

  requests.set(path, request);
  return request;
}
