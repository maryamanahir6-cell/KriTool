import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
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
  const demo = useWorkspaceDemo();
  const isPartner = role === "partner";
  const base = isPartner ? "/partner" : "/dashboard";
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

  const user = dashboard.data?.user;
  const userName = user?.name || user?.firstName || user?.surnom || "Client";
  const notificationItems = dashboard.data?.notifications?.items;
  const notifications = Array.isArray(notificationItems) ? notificationItems.map((notification) => ({ ...notification, read: notification.read || readNotificationIds.includes(notification.id) })) : [];
  const markAllNotificationsRead = () => setReadNotificationIds(notifications.map((notification) => notification.id));
  const handleNotificationSelect = (notification) => {
    setReadNotificationIds((current) => [...new Set([...current, notification.id])]);
    navigate(notification.href ?? `${base}/notifications`);
  };

  return (
    <div className={`dashboard-shell${showContent ? " dashboard-shell--with-content" : ""}${isSidebarCollapsed ? "" : " dashboard-shell--expanded"}`}>
      {showContent && <Topbar searchQuery={searchQuery} onSearchChange={setSearchQuery} onOpenMobileMenu={() => setIsMobileMenuOpen((open) => !open)} mobileMenuOpen={isMobileMenuOpen} notifications={notifications} unreadCount={notifications.filter((item) => !item.read).length} onMarkAllNotificationsRead={markAllNotificationsRead} onNotificationSelect={handleNotificationSelect} onViewAllNotifications={() => navigate(`${base}/notifications`)} profileTo={`${base}/settings`} userName={userName} userRole={isPartner ? "Partenaire" : "Client"} userInitials={user?.initials || userName.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()} />}
      <Sidebar role={role} profile={profile} isCollapsed={isSidebarCollapsed} isMobileOpen={isMobileMenuOpen} onCloseMobile={() => setIsMobileMenuOpen(false)} onMouseEnter={() => setIsSidebarCollapsed(false)} onMouseLeave={() => setIsSidebarCollapsed(true)} />
      {showContent && <div className="dashboard-main-wrapper" ref={scrollContainer}><main className="dashboard-content">{workspacePreview && <p className="ws-demo-note">Mode maquette · Données et actions locales</p>}<div className="ws-page-transition" key={location.pathname}><Outlet context={{ dashboard, role, base, demo, userName, searchQuery, setSearchQuery, notifications, markAllNotificationsRead, onNotificationSelect: handleNotificationSelect }} /></div></main></div>}
    </div>
  );
}
