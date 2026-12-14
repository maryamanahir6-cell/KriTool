import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { clearOnce } from "../api/once";
import { clearSessionToken, getSessionToken } from "../../features/auth/sessionToken";

const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api")
  .replace(/\/+$/, "");

export function useLogout() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function logout() {
    if (busy) return;

    const token = getSessionToken();
    setBusy(true);
    setError("");

    try {
      if (token) {
        const response = await fetch(`${apiBase}/deconnexion`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok && response.status !== 401) {
          throw new Error("Déconnexion impossible. Réessaie.");
        }
      }

      clearSessionToken(token);
      clearOnce();
      navigate("/", { replace: true });
    } catch {
      setError("Déconnexion impossible. Vérifie la connexion et réessaie.");
    } finally {
      setBusy(false);
    }
  }

  return { logout, busy, error };
}