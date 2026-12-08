import { useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';

type WorkspaceProfile = {
  name?: string;
  firstName?: string;
  surnom?: string;
  nom?: string;
  prenom?: string;
  role: string;
};

type Props = {
  role: 'client' | 'partenaire';
  children: ReactNode | ((profile: WorkspaceProfile) => ReactNode);
};

type Status = 'loading' | 'allowed' | 'login' | 'forbidden' | 'error';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export default function RequireRole({ role, children }: Props) {
  const token = localStorage.getItem('token');
  const [status, setStatus] = useState<Status>('loading');
  const [authorized, setAuthorized] = useState<{ token: string; profile: WorkspaceProfile } | null>(null);

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();
<<<<<<< HEAD

    async function checkProfile(token: string) {
=======
    async function checkProfile() {
>>>>>>> 8da15b1152e34de18e82a5cf6cd212cd5fd3cd47
      try {
        const response = await fetch(`${apiBase}/profile`, {
          signal: controller.signal,
          headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        });

        if (controller.signal.aborted) return;
        if (response.status === 401) {
          if (localStorage.getItem('token') === token) localStorage.removeItem('token');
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
<<<<<<< HEAD

        if (!controller.signal.aborted) {
          if (profile?.role === role) {
            setAuthorized({ token, profile });
            setStatus('allowed');
          } else {
            setAuthorized(null);
            setStatus('forbidden');
          }
        }
=======
        if (!controller.signal.aborted) setStatus(profile.role === role ? 'allowed' : 'forbidden');
>>>>>>> 8da15b1152e34de18e82a5cf6cd212cd5fd3cd47
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }

    void checkProfile(token);
    return () => controller.abort();
  }, [token, role]);

  if (!token || status === 'login') {
    return <Navigate to="/connexion" replace state={{ authBackground: '/' }} />;
  }

  // Le shell est monté immédiatement : la sidebar et le dashboard apparaissent
  // ensemble pendant que le contrôle d'accès se termine en arrière-plan.
  if (status === 'loading') return <>{children}</>;
  if (status === 'forbidden') return <p role="alert">Accès refusé à cet espace.</p>;
  if (status === 'error') return <p role="alert">Profil indisponible. Recharge la page pour réessayer.</p>;

<<<<<<< HEAD
  if (authorized?.token !== token || authorized?.profile.role !== role) {
    return <p role="status">Vérification du compte…</p>;
  }
  return <>{typeof children === 'function' ? children(authorized.profile) : children}</>;
}
=======
  return <>{children}</>;
}
>>>>>>> 8da15b1152e34de18e82a5cf6cd212cd5fd3cd47
