import { useEffect, useState } from "react";
import { fetchDashboardData } from "../api/clientApi";

export function useDashboardData() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      try {
        const result = await fetchDashboardData({
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setData(result);
        }
      } catch (caughtError) {
        if (!controller.signal.aborted) {
          setError(
            caughtError instanceof Error
              ? caughtError
              : new Error("Une erreur inconnue est survenue."),
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    // Au montage, charge les données ; au démontage, annule la requête.
    loadDashboard();
    return () => controller.abort();
  }, []);

  return { data, loading, error };
}
