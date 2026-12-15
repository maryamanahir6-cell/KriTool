import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import Sidebar from "../../layouts/Sidebar";
import Topbar from "../../layouts/Topbar";
import "../../layouts/DashboardLayout.css";
import "../../layouts/WorkspaceTheme.css";
import PageLoading from "../../shared/ui/PageLoading";
import { clearOnce } from "../../shared/api/once";
import { fetchProfile } from "./api/profileApi";
import { clearSessionToken, getSessionToken } from "./sessionToken";

type WorkspaceProfile = {
  name?: string;
  firstName?: string;
  surnom?: string;
  nom?: string;
  prenom?: string;
  roles?: string[];
  role: string;
};

type Props = {
  role: "client" | "partenaire" | "admin";
  children?: ReactNode | ((profile: WorkspaceProfile) => ReactNode);
  render?: (profile: WorkspaceProfile) => ReactNode;
};

type Status = "loading" | "allowed" | "login" | "forbidden" | "error";

export default function RequireRole({ role, children, render }: Props) {
  const token = getSessionToken();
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
        const profile = await fetchProfile(token);
        if (controller.signal.aborted) return;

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
      } catch (error) {
        if (controller.signal.aborted) return;

        const statusCode =
          typeof error === "object" &&
          error !== null &&
          "status" in error &&
          typeof error.status === "number"
            ? error.status
            : undefined;

        if (statusCode === 401) {
          if (getSessionToken() === token) {
            clearSessionToken(token);
            clearOnce();
          }
          setStatus("login");
          return;
        }

        if (statusCode === 403) {
          setStatus("forbidden");
          return;
        }

        setStatus("error");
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
    const isAdmin = role === "admin";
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
          userName={isAdmin ? "Administration" : isPartner ? "Partenaire" : "Client"}
          userRole={isAdmin ? "Administration" : isPartner ? "Partenaire" : "Client"}
          userInitials={isAdmin ? "AD" : isPartner ? "PA" : "CL"}
          profileTo={isAdmin ? "/admin/overview" : isPartner ? "/partner/settings" : "/dashboard/settings"}
        />
        <Sidebar
          role={isAdmin ? "admin" : isPartner ? "partner" : "client"}
          profile={undefined}
          isCollapsed
          isMobileOpen={false}
          onCloseMobile={() => {}}
          onMouseEnter={() => {}}
          onMouseLeave={() => {}}
          onLogout={() => {}}
        />
        <div className="dashboard-main-wrapper">
          <main className="dashboard-content"><PageLoading label="Vérification du compte…" /></main>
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
  if (role !== "admin" && authorized.profile.role !== role) {
    const cible = role === "client" ? "/devenirClient" : "/devenirPartenaire";
    const destination = location.pathname + location.search + location.hash;
    return <Navigate to={cible} replace state={{ workspaceDestination: destination }} />;
  }
  if (render) return <>{render(authorized.profile)}</>;
  return (
    <>
      {typeof children === "function" ? children(authorized.profile) : children}
    </>
  );
}
