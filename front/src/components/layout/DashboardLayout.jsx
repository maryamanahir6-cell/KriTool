import { useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  markAllNotificationsRead as markAllNotificationsReadApi,
  markNotificationRead,
} from "../../api/clientApi";
import { useDashboardData } from "../../hooks/useDashboardData";
import { mockDashboard } from "../../data/mockDashboard";
import { useWorkspaceDemo } from "../../features/workspace/useWorkspaceDemo";
import { workspacePreview } from "../../features/workspace/demoConfig";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import "./DashboardLayout.css";
import "./WorkspaceTheme.css";

const partnerDashboard = { data: { user: { name: "Atelier du Nord", initials: "AN" }, notifications: { items: [] } }, loading: false, error: null };

function ClientDashboardLayout({ profile }) {
  return <WorkspaceLayout role="client" profile={profile} dashboard={useDashboardData()} />;
}

export default function DashboardLayout({ role = "client", profile }) {
  if (role === "partner") return <WorkspaceLayout role="partner" profile={profile} dashboard={partnerDashboard} />;
  if (workspacePreview) return <WorkspaceLayout role="client" profile={profile} dashboard={{ data: mockDashboard, loading: false, error: null }} />;
  return <ClientDashboardLayout profile={profile} />;
}

function WorkspaceLayout({ role, profile, dashboard }) {
  const navigate = useNavigate();
  const location = useLocation();
  const scrollContainer = useRef(null);
  const previousPath = useRef(location.pathname.replace(/\/+$/, "").toLowerCase());
  const demo = useWorkspaceDemo();
  const isPartner = role === "partner";
  const base = isPartner ? "/partner" : "/dashboard";
  const currentPath = location.pathname.replace(/\/+$/, "").toLowerCase();
  const notificationsPath = `${base}/notifications`;
  const showContent = currentPath !== base;
  const [readNotificationIds, setReadNotificationIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notificationActionError, setNotificationActionError] = useState("");

  useEffect(() => {
    scrollContainer.current?.scrollTo({ top: 0 });
  }, [location.pathname]);
  useEffect(() => {
    if (location.pathname.replace(/\/+$/, "").toLowerCase() === base) navigate(`${base}/overview`, { replace: true });
  }, [base, location.pathname, navigate]);
  useEffect(() => {
    const enteredNotifications = previousPath.current !== currentPath;
    previousPath.current = currentPath;
    if (!isPartner && enteredNotifications && currentPath === notificationsPath) {
      dashboard.refresh?.();
    }
  }, [currentPath, dashboard.refresh, isPartner, notificationsPath]);
  useEffect(() => {
    if (isPartner || typeof dashboard.refresh !== "function") return undefined;

    const refreshOnFocus = () => dashboard.refresh();
    window.addEventListener("focus", refreshOnFocus);
    return () => window.removeEventListener("focus", refreshOnFocus);
  }, [dashboard.refresh, isPartner]);
  useEffect(() => {
    if (
      isPartner ||
      typeof dashboard.refresh !== "function" ||
      currentPath !== notificationsPath
    ) {
      return undefined;
    }

    const refreshWhenVisible = () => {
      if (!document.hidden) dashboard.refresh();
    };
    const intervalId = window.setInterval(refreshWhenVisible, 30000);
    return () => window.clearInterval(intervalId);
  }, [currentPath, dashboard.refresh, isPartner, notificationsPath]);

  const user = dashboard.data?.user;
  const userName = user?.name || user?.firstName || user?.surnom || "Client";
  const notificationItems = dashboard.data?.notifications?.items;
  const notificationItemsRef = useRef([]);
  notificationItemsRef.current = Array.isArray(notificationItems)
    ? notificationItems
    : [];
  const notifications = Array.isArray(notificationItems) ? notificationItems.map((notification) => ({ ...notification, read: notification.read || readNotificationIds.includes(notification.id) })) : [];
  const markAllNotificationsRead = useCallback(async () => {
    setNotificationActionError("");
    const ids = notificationItemsRef.current.map((notification) => notification.id);
    if (typeof dashboard.refresh !== "function") {
      setReadNotificationIds((current) => [...new Set([...current, ...ids])]);
      return;
    }

    try {
      await markAllNotificationsReadApi();
      setReadNotificationIds((current) => [...new Set([...current, ...ids])]);
      dashboard.refresh();
    } catch (cause) {
      setNotificationActionError(
        cause instanceof Error
          ? cause.message
          : "Impossible de marquer les notifications comme lues.",
      );
    }
  }, [dashboard.refresh]);
  const handleNotificationSelect = useCallback((notification) => {
    setNotificationActionError("");
    if (notification.read) {
      navigate(notification.href ?? `${base}/notifications`);
      return;
    }

    if (typeof dashboard.refresh !== "function") {
      setReadNotificationIds((current) => [...new Set([...current, notification.id])]);
      navigate(notification.href ?? `${base}/notifications`);
      return;
    }

    if (!notification.notificationId) {
      setNotificationActionError("Cette notification ne peut pas être identifiée.");
      navigate(notification.href ?? `${base}/notifications`);
      return;
    }

    markNotificationRead(notification.notificationId)
      .then(() => {
        setReadNotificationIds((current) => [...new Set([...current, notification.id])]);
        dashboard.refresh();
      })
      .catch((cause) => {
        setNotificationActionError(
          cause instanceof Error
            ? cause.message
            : "Impossible de marquer la notification comme lue.",
        );
      });
    navigate(notification.href ?? `${base}/notifications`);
  }, [base, dashboard.refresh, navigate]);

  return (
    <div className={`dashboard-shell${showContent ? " dashboard-shell--with-content" : ""}${isSidebarCollapsed ? "" : " dashboard-shell--expanded"}`}>
      {showContent && <Topbar searchQuery={searchQuery} onSearchChange={setSearchQuery} onOpenMobileMenu={() => setIsMobileMenuOpen((open) => !open)} mobileMenuOpen={isMobileMenuOpen} notifications={notifications} unreadCount={notifications.filter((item) => !item.read).length} onMarkAllNotificationsRead={markAllNotificationsRead} onNotificationSelect={handleNotificationSelect} onViewAllNotifications={() => navigate(`${base}/notifications`)} profileTo={`${base}/settings`} userName={userName} userRole={isPartner ? "Partenaire" : "Client"} userInitials={user?.initials || userName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} />}
      <Sidebar role={role} profile={profile} isCollapsed={isSidebarCollapsed} isMobileOpen={isMobileMenuOpen} onCloseMobile={() => setIsMobileMenuOpen(false)} onMouseEnter={() => setIsSidebarCollapsed(false)} onMouseLeave={() => setIsSidebarCollapsed(true)} />
      {showContent && <div className="dashboard-main-wrapper" ref={scrollContainer}><main className="dashboard-content">{workspacePreview && <p className="ws-demo-note">Mode maquette · Données et actions locales</p>}{notificationActionError && <p className="ws-error" role="alert">{notificationActionError}</p>}<div className="ws-page-transition" key={location.pathname}><Outlet context={{ dashboard, role, base, demo, userName, searchQuery, setSearchQuery, notifications, markAllNotificationsRead, onNotificationSelect: handleNotificationSelect }} /></div></main></div>}
    </div>
  );
}
