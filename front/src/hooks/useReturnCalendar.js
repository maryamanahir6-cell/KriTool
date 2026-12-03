import { useEffect, useState } from "react";
import { fetchReturnCalendar } from "../api/clientApi";

// monthKey = "YYYY-MM" ; recharge les retours à chaque changement de mois
export function useReturnCalendar(monthKey) {
  const [rentals, setRentals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchReturnCalendar(monthKey, { signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted) setRentals(items);
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setRentals([]);
        setError(caught instanceof Error ? caught : new Error("Erreur inconnue."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [monthKey]);

  return { rentals, loading, error };
}
