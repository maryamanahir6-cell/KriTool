import { useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useDashboardData } from "../../features/client/hooks/useDashboardData";
import { mockDashboard } from "../../features/client/demo/mockDashboard";
import { useWorkspaceDemo } from "../../features/workspace/useWorkspaceDemo";
import { workspacePreview } from "../../features/workspace/demoConfig";
import {
  PARTNER_NOTIFICATIONS_SYNC_EVENT,
  chargerNotificationsPartenaire,
  demoNotificationsPartenaire,
  formaterNotificationPourPopover,
  marquerNotificationPartenaireLue,
  notifierMiseAJourNotificationsPartenaire,
} from "../../features/notifications/partenaireNotifications";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import "./DashboardLayout.css";
import "./WorkspaceTheme.css";

const emptyDashboard = { data: {}, loading: false, error: null };

function ClientDashboardLayout({ profile }) {
  return <WorkspaceLayout role="client" profile={profile} dashboard={useDashboardData()} />;
}

function PartnerDashboardLayout({ profile }) {
  const navigate = useNavigate();
  const [items, setItems] = useState(() =>
    workspacePreview ? demoNotificationsPartenaire : [],
  );
  const [unreadTotal, setUnreadTotal] = useState(() =>
    workspacePreview ? demoNotificationsPartenaire.filter((n) => !n.lu).length : 0,
  );

  const loadNotifications = useCallback((signal) => {
    if (workspacePreview) return;
    chargerNotificationsPartenaire(signal)
      .then(({ notifications, nonLues }) => {
        if (signal?.aborted) return;
        setItems(notifications);
        setUnreadTotal(nonLues);
      })
      .catch(() => {
        // Silencieux dans la barre supérieure pour ne pas bloquer le tableau de bord.
      });
  }, []);

  useEffect(() => {
    if (workspacePreview) return undefined;
    const controller = new AbortController();
    loadNotifications(controller.signal);

    const handleSync = () => loadNotifications();
    window.addEventListener(PARTNER_NOTIFICATIONS_SYNC_EVENT, handleSync);
    return () => {
      controller.abort();
      window.removeEventListener(PARTNER_NOTIFICATIONS_SYNC_EVENT, handleSync);
    };
  }, [loadNotifications]);

  const formattedNotifications = items.map(formaterNotificationPourPopover);

  const handleMarkAllRead = async () => {
    if (unreadTotal === 0) return;
    if (!workspacePreview) {
      try {
        await marquerNotificationPartenaireLue();
        notifierMiseAJourNotificationsPartenaire();
      } catch {
        return;
      }
    }
    setItems((current) => current.map((item) => ({ ...item, lu: true })));
    setUnreadTotal(0);
  };

  const handleSelect = async (notification) => {
    if (!notification.read) {
      if (!workspacePreview) {
        try {
          await marquerNotificationPartenaireLue(notification.id);
          notifierMiseAJourNotificationsPartenaire();
        } catch {
          // On navigue tout de même vers la cible.
        }
      }
      setItems((current) =>
        current.map((item) =>
          item.id === notification.id ? { ...item, lu: true } : item,
        ),
      );
      setUnreadTotal((count) => Math.max(0, count - 1));
    }
    navigate(notification.href ?? "/partner/notifications");
  };

  return (
    <WorkspaceLayout
      role="partner"
      profile={profile}
      dashboard={emptyDashboard}
      partnerNotifications={{
        notifications: formattedNotifications,
        unreadCount: unreadTotal,
        onMarkAllRead: handleMarkAllRead,
        onSelect: handleSelect,
      }}
    />
  );
}

export default function DashboardLayout({ role = "client", profile }) {
  if (role === "partner") return <PartnerDashboardLayout profile={profile} />;
  if (role !== "client") return <WorkspaceLayout role={role} profile={profile} dashboard={emptyDashboard} />;
  if (workspacePreview) return <WorkspaceLayout role="client" profile={profile} dashboard={{ data: mockDashboard, loading: false, error: null }} />;
  return <ClientDashboardLayout profile={profile} />;
}

function WorkspaceLayout({ role, profile, dashboard, partnerNotifications }) {
  const navigate = useNavigate();
  const location = useLocation();
  const scrollContainer = useRef(null);
  const demo = useWorkspaceDemo();
  const isPartner = role === "partner";
  const isAdmin = role === "admin";
  const base = isAdmin ? "/admin" : isPartner ? "/partner" : "/dashboard";
  const showContent = location.pathname.replace(/\/+$/, "").toLowerCase() !== base;
  const [readNotificationIds, setReadNotificationIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    scrollContainer.current?.scrollTo({ top: 0 });
  }, [location.pathname]);
  useEffect(() => {
    if (location.pathname.replace(/\/+$/, "").toLowerCase() === base) navigate(`${base}/overview`, { replace: true });
  }, [base, location.pathname, navigate]);

  const user = role === "client" ? dashboard.data?.user : profile;
  const userName = user?.name || user?.firstName || user?.surnom || [user?.prenom, user?.nom].filter(Boolean).join(" ") || (isAdmin ? "Administration" : isPartner ? "Partenaire" : "Client");
  const notificationItems = dashboard.data?.notifications?.items;
  const clientNotifications = Array.isArray(notificationItems) ? notificationItems.map((notification) => ({ ...notification, read: notification.read || readNotificationIds.includes(notification.id) })) : [];
  const notifications = partnerNotifications ? partnerNotifications.notifications : clientNotifications;
  const unreadCount = partnerNotifications ? partnerNotifications.unreadCount : notifications.filter((item) => !item.read).length;
  const markAllNotificationsRead = partnerNotifications
    ? partnerNotifications.onMarkAllRead
    : () => setReadNotificationIds(notifications.map((notification) => notification.id));
  const handleNotificationSelect = partnerNotifications
    ? partnerNotifications.onSelect
    : (notification) => {
      setReadNotificationIds((current) => [...new Set([...current, notification.id])]);
      navigate(notification.href ?? `${base}/notifications`);
    };

  return (
    <div className={`dashboard-shell${showContent ? " dashboard-shell--with-content" : ""}${isSidebarCollapsed ? "" : " dashboard-shell--expanded"}`}>
      <a className="workspace-skip" href="#workspace-main">Aller au contenu</a>
      {showContent && <Topbar notificationMode={isAdmin ? "hidden" : "popover"} searchQuery={searchQuery} onSearchChange={setSearchQuery} onOpenMobileMenu={() => setIsMobileMenuOpen((open) => !open)} mobileMenuOpen={isMobileMenuOpen} notifications={notifications} unreadCount={unreadCount} onMarkAllNotificationsRead={markAllNotificationsRead} onNotificationSelect={handleNotificationSelect} onViewAllNotifications={() => navigate(`${base}/notifications`)} profileTo={`${base}/settings`} userName={userName} userRole={isAdmin ? "Administration" : isPartner ? "Partenaire" : "Client"} userInitials={user?.initials || userName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} />}
      <Sidebar role={role} profile={profile} isCollapsed={isSidebarCollapsed && !isMobileMenuOpen} isMobileOpen={isMobileMenuOpen} onCloseMobile={() => setIsMobileMenuOpen(false)} onMouseEnter={() => setIsSidebarCollapsed(false)} onMouseLeave={() => setIsSidebarCollapsed(true)} />
      {showContent && <div className="dashboard-main-wrapper" ref={scrollContainer}><main id="workspace-main" tabIndex={-1} className="dashboard-content">{!isAdmin && workspacePreview && <p className="ws-demo-note">Mode maquette · Données et actions locales</p>}<div className={isAdmin ? "ws-page-transition k-admin k-admin-main" : "ws-page-transition"} key={location.pathname}><Outlet context={{ dashboard, role, base, demo, userName, searchQuery, setSearchQuery, notifications, markAllNotificationsRead, onNotificationSelect: handleNotificationSelect }} /></div></main></div>}
    </div>
  );
}
