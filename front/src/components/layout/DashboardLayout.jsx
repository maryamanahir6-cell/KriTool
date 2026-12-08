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

function ClientDashboardLayout() {
  const dashboard = useDashboardData();
  return <WorkspaceLayout role="client" dashboard={dashboard} />;
}

export default function DashboardLayout({ role = "client" }) {
  if (role === "partner")
    return <WorkspaceLayout role="partner" dashboard={partnerDashboard} />;
  if (workspacePreview) {
    return (
      <WorkspaceLayout
        role="client"
        dashboard={{ data: mockDashboard, loading: false, error: null }}
      />
    );
  }
  return <ClientDashboardLayout />;
}

function WorkspaceLayout({ role, dashboard }) {
  const navigate = useNavigate();
  const location = useLocation();
  const scrollContainer = useRef(null);
  useEffect(() => {
    scrollContainer.current?.scrollTo({ top: 0 });
  }, [location.pathname]);
  const demo = useWorkspaceDemo();
  const isPartner = role === "partner";
  const base = isPartner ? "/partner" : "/dashboard";
  const showContent =
    location.pathname.replace(/\/+$/, "").toLowerCase() !== base;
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
  const userName = user?.name || user?.firstName || user?.surnom || "Client";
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
      )}
    </div>
  );
}
