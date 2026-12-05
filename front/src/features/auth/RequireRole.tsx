import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';

type Props = {
  role: 'client' | 'partenaire';
  children: ReactNode;
  verifiedRole?: 'client' | 'partenaire';
};

type Status = 'loading' | 'allowed' | 'login' | 'forbidden' | 'error';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api')
  .replace(/\/+$/, '');

export default function RequireRole({ role, children, verifiedRole }: Props) {
  const token = localStorage.getItem('token');
  const [status, setStatus] = useState<Status>(
    verifiedRole === role ? 'allowed' : 'loading',
  );
  const verifiedToken = useRef<string | null>(
    verifiedRole === role ? token : null,
  );

  useEffect(() => {
    if (!token) return;
    if (verifiedRole === role || verifiedToken.current === token) {
      verifiedToken.current = token;
      setStatus('allowed');
      return;
    }

    const controller = new AbortController();

    async function checkProfile() {
      try {
        const response = await fetch(`${apiBase}/profile`, {
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });

        if (controller.signal.aborted) return;

        if (response.status === 401) {
          if (localStorage.getItem('token') === token) {
            localStorage.removeItem('token');
          }
          setStatus('login');
          return;
        }

        if (response.status === 403) {
          setStatus('forbidden');
          return;
        }

        if (!response.ok) {
          setStatus('error');
          return;
        }

        const body = await response.json();
        const profile = body.user ?? body.utilisateur ?? body.data ?? body;

        if (!controller.signal.aborted) {
          const allowed = profile.role === role;
          if (allowed) verifiedToken.current = token;
          setStatus(allowed ? 'allowed' : 'forbidden');
        }
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }

    void checkProfile();
    return () => controller.abort();
  }, [token, role, verifiedRole]);

  if (!token || status === 'login') {
    return <Navigate to="/connexion" replace state={{ authBackground: '/' }} />;
  }

  if (status === 'loading') return <p role="status">Vérification du compte…</p>;
  if (status === 'forbidden') return <p role="alert">Accès refusé à cet espace.</p>;
  if (status === 'error') return <p role="alert">Profil indisponible. Recharge la page pour réessayer.</p>;

  return <>{children}</>;
}