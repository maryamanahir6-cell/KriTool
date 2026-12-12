import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import Sidebar from "../../components/layout/Sidebar";
import Topbar from "../../components/layout/Topbar";

type WorkspaceProfile = {
  name?: string;
  firstName?: string;
  surnom?: string;
  nom?: string;
  prenom?: string;
  role: string;
};

type Props = {
  role: "client" | "partenaire" | "admin";
  children?: ReactNode | ((profile: WorkspaceProfile) => ReactNode);
  render?: (profile: WorkspaceProfile) => ReactNode;
};

type Status = "loading" | "allowed" | "login" | "forbidden" | "error";

const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
  /\/+$/,
  "",
);

export default function RequireRole({ role, children, render }: Props) {
  const token = localStorage.getItem("token");
  const location = useLocation();
  const [status, setStatus] = useState<Status>("loading");
  const [authorized, setAuthorized] = useState<{
    token: string;
    authorizedRole: Props["role"];
    profile: WorkspaceProfile;
  } | null>(null);

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    async function checkProfile(token: string) {
      try {
        const response = await fetch(`${apiBase}/profile`, {
          signal: controller.signal,
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
        });

        if (controller.signal.aborted) return;

        if (response.status === 401) {
          if (localStorage.getItem("token") === token) {
            localStorage.removeItem("token");
          }
          setStatus("login");
          return;
        }

        if (response.status === 403) {
          setStatus("forbidden");
          return;
        }

        if (!response.ok) {
          setStatus("error");
          return;
        }

        const body = await response.json();
        const profile = body.user ?? body.utilisateur ?? body.data ?? body;

        if (!controller.signal.aborted) {
          const normalizedRole =
            profile?.role === "administrateur" ? "admin" : profile?.role;
          const roles = Array.isArray(profile?.roles) ? profile.roles : [];
          if (normalizedRole === role || roles.includes(role)) {
            setAuthorized({
              token,
              authorizedRole: role,
              profile: { ...profile, role: normalizedRole },
            });
            setStatus("allowed");
          } else {
            setAuthorized(null);
            setStatus("forbidden");
          }
        }
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }

    void checkProfile(token);
    return () => controller.abort();
  }, [token, role]);

  if (!token || status === "login") {
    return (
      <Navigate
        to="/connexion"
        replace
        state={{ authBackground: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (status === "loading") {
    const isPartner = role === "partenaire";
    return (
      <div
        className="dashboard-shell dashboard-shell--loading"
        role="status"
        aria-label="Vérification du compte"
      >
        <Topbar
          onOpenMobileMenu={() => {}}
          onMarkAllNotificationsRead={() => {}}
          onNotificationSelect={() => {}}
          onViewAllNotifications={() => {}}
          userName="Client"
          userRole={isPartner ? "Partenaire" : "Client"}
          userInitials="CL"
          profileTo={isPartner ? "/partner/settings" : "/dashboard/settings"}
        />
        <Sidebar
          role={isPartner ? "partner" : "client"}
          profile={undefined}
          isCollapsed
          isMobileOpen={false}
          onCloseMobile={() => {}}
          onMouseEnter={() => {}}
          onMouseLeave={() => {}}
          onLogout={() => {}}
        />
        <div className="dashboard-main-wrapper">
          <main className="dashboard-content dashboard-loading-placeholder" />
        </div>
      </div>
    );
  }
  if (status === "forbidden")
    return <p role="alert">Accès refusé à cet espace.</p>;
  if (status === "error")
    return (
      <p role="alert">Profil indisponible. Recharge la page pour réessayer.</p>
    );

  if (authorized?.token !== token || authorized?.authorizedRole !== role) {
    return <p role="status">Vérification du compte…</p>;
  }
  if (render) return <>{render(authorized.profile)}</>;
  return (
    <>
      {typeof children === "function" ? children(authorized.profile) : children}
    </>
  );
}
