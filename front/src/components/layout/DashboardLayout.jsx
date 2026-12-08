import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronRight, LogOut, Menu, X } from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useDashboardData } from "../../hooks/useDashboardData";
import { mockDashboard } from "../../data/mockDashboard";
import { useWorkspaceDemo } from "../../features/workspace/useWorkspaceDemo";
import { workspacePreview } from "../../features/workspace/demoConfig";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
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
  const [searchQuery, setSearchQuery] = useState("");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const currentPath = location.pathname.replace(/\/+$/, "").toLowerCase();
    if (currentPath === base) {
      navigate(`${base}/overview`, { replace: true });
      return;
    }
    scrollContainer.current?.scrollTo({ top: 0 });
  }, [base, location.pathname, navigate]);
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
    <div
      className={`dashboard-shell${showContent ? " dashboard-shell--with-content" : ""}${
        isSidebarCollapsed ? "" : " dashboard-shell--expanded"
      }`}
    >
      {showContent && (
        <Topbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenMobileMenu={() => setIsMobileMenuOpen((open) => !open)}
          mobileMenuOpen={isMobileMenuOpen}
          notifications={notifications}
          unreadCount={notifications.filter((item) => !item.read).length}
          onMarkAllNotificationsRead={markAllNotificationsRead}
          onNotificationSelect={handleNotificationSelect}
          onViewAllNotifications={() => navigate(`${base}/notifications`)}
          profileTo={`${base}/settings`}
          userName={userName}
          userRole={isPartner ? "Partenaire" : "Client"}
          userInitials={user?.initials || userName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}
        />
      )}

      <Sidebar
        role={role}
        isCollapsed={isSidebarCollapsed}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onMouseEnter={() => setIsSidebarCollapsed(false)}
        onMouseLeave={() => setIsSidebarCollapsed(true)}
      />

      {showContent && (
        <div className="dashboard-main-wrapper" ref={scrollContainer}>
          <main className="dashboard-content">
            {workspacePreview && (
              <p className="ws-demo-note">
                Mode maquette · Données et actions locales
              </p>
            )}
            <div className="ws-page-transition" key={location.pathname}>
              <Outlet
                context={{
                  dashboard,
                  role,
                  base,
                  demo,
                  userName,
                  searchQuery,
                  setSearchQuery,
                  notifications,
                  markAllNotificationsRead,
                  onNotificationSelect: handleNotificationSelect,
                }}
              />
            </div>
          </main>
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
