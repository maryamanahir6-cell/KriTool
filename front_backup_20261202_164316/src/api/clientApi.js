import { mockDashboard } from "../data/mockDashboard";

const DEMO_DELAY_MS = 250;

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

// Cette fonction isolera les données fictives du futur appel Axios.
export async function fetchDashboardData({ signal } = {}) {
  await waitForDemoResponse(signal);
  return mockDashboard;
}
