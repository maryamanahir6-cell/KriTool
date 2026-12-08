import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronRight, LogOut, Menu, X } from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useDashboardData } from "../../hooks/useDashboardData";
import { mockDashboard } from "../../data/mockDashboard";
import { useWorkspaceDemo } from "../../features/workspace/useWorkspaceDemo";
import { workspacePreview } from "../../features/workspace/demoConfig";
import { useLogout } from "../../hooks/useLogout";
import logo from "../../assets/logoKritool.webp";
import Sidebar, { getWorkspaceSection } from "./Sidebar";
import "./DashboardLayout.css";
import "./WorkspaceTheme.css";
import "./Atelier.css";

const partnerDashboard = {
  data: {
    user: { name: "Atelier du Nord", initials: "AN" },
    notifications: {
      items: [
        {
          id: "demo-request",
          category: "reservation",
          title: "Demande reçue",
          message: "Salma a demandé une perceuse.",
          time: "09:30",
          period: "Aujourd’hui",
          read: false,
          href: "/partner/demandes/1042",
        },
      ],
    },
  },
  loading: false,
  error: null,
};

function ClientDashboardLayout(props) {
  const dashboard = useDashboardData();
  return <WorkspaceLayout {...props} role="client" dashboard={dashboard} />;
}

export default function DashboardLayout({ role = "client", ...props }) {
  if (role === "partner")
    return <WorkspaceLayout {...props} role="partner" dashboard={workspacePreview ? partnerDashboard : { data: null }} />;
  if (workspacePreview) {
    return (
      <WorkspaceLayout
        {...props}
        role="client"
        dashboard={{ data: mockDashboard, loading: false, error: null }}
      />
    );
  }
  return <ClientDashboardLayout {...props} />;
}

function WorkspaceLayout({ role, dashboard, returnTo="/", profile }) {
  const navigate = useNavigate();
  const location = useLocation();
  const menuButton = useRef(null);
  const [menuPath, setMenuPath] = useState(null);
  const menuOpen = menuPath === location.pathname;
  const { logout, busy, error } = useLogout();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);
  const demo = useWorkspaceDemo();
  const isPartner = role === "partner";
  const base = isPartner ? "/partner" : "/dashboard";
  const backendAnnouncementPage = isPartner && (
    location.pathname === `${base}/annonces`
    || location.pathname.startsWith(`${base}/annonces/`)
    || location.pathname === `${base}/ajouter-annonce`
  );
  const [readNotificationIds, setReadNotificationIds] = useState([]);
  const user = dashboard.data?.user;
  const userName = user?.name || profile?.name || profile?.surnom
    || [profile?.prenom, profile?.nom].filter(Boolean).join(" ")
    || user?.firstName || profile?.firstName || (isPartner ? "Partenaire" : "Client");
  const initials = userName.split(/\s+/).slice(0, 2).map(name => name.charAt(0)).join("").toUpperCase();
  const area = isPartner ? "Espace partenaire" : "Espace client";
  const section = getWorkspaceSection(role, location.pathname);
  const notificationItems = dashboard.data?.notifications?.items;
  const notifications = Array.isArray(notificationItems)
    ? notificationItems.map((notification) => ({
        ...notification,
        read:
          notification.read || readNotificationIds.includes(notification.id),
      }))
    : [];

  const markAllNotificationsRead = () => {
    setReadNotificationIds(
      notifications.map((notification) => notification.id),
    );
  };

  const handleNotificationSelect = (notification) => {
    setReadNotificationIds((current) => [
      ...new Set([...current, notification.id]),
    ]);
    navigate(notification.href ?? `${base}/notifications`);
  };

  return (
    <div className="dashboard-shell atelier" onKeyDown={event => {
      if (event.key === "Escape" && menuOpen) {
        setMenuPath(null);
        menuButton.current?.focus();
      }
    }}>
      <a className="atelier-skip" href="#atelier-content" onClick={event => {
        event.preventDefault();
        document.getElementById("atelier-content")?.focus();
      }}>Aller au contenu</a>
      <header className="atelier-top">
        <div className="atelier-top-group">
          <button ref={menuButton} className="atelier-icon atelier-toggle" type="button" aria-expanded={menuOpen}
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"} aria-controls="workspace-sidebar"
            onClick={() => setMenuPath(menuOpen ? null : location.pathname)}>
            {menuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
          <Link className="atelier-brand" to={base + "/overview"}>
            <span className="atelier-logo"><img src={logo} alt="" /></span>
            <strong>Kri<span>Tool</span></strong>
          </Link>
        </div>
        <div className="atelier-top-group">
          <Link className="atelier-return" to={returnTo}>Retour au site <ArrowUpRight size={16} aria-hidden="true" /></Link>
          <div className="atelier-account"><span aria-hidden="true">{initials}</span><strong>{userName}</strong></div>
          <button className="atelier-icon" type="button" onClick={logout} disabled={busy} aria-label="Déconnexion" title="Déconnexion">
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
        {error && <p className="atelier-error" role="alert">{error}</p>}
      </header>
      <div className="atelier-frame">
        <Sidebar role={role} open={menuOpen} onSelect={() => setMenuPath(null)} />
        <main className="dashboard-content atelier-content" id="atelier-content" tabIndex={-1}>
          <nav className="atelier-crumb" aria-label="Fil d’Ariane">
            <Link to={base + "/overview"}>{area}</Link><ChevronRight size={15} aria-hidden="true" />
            <span aria-current="page">{section}</span>
          </nav>
          {workspacePreview && !backendAnnouncementPage && <p className="ws-demo-note">Mode maquette · Données et actions locales</p>}
          <Outlet context={{
            dashboard, role, base, demo, userName, searchQuery: "", notifications,
            markAllNotificationsRead, onNotificationSelect: handleNotificationSelect,
          }} />
        </main>
      </div>
    </div>
  );
}
