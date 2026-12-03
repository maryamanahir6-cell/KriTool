import { useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { fetchDashboardData, markAllNotificationsRead as markAllNotificationsReadApi, markNotificationRead } from "../../api/clientApi";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import "./DashboardLayout.css";

export default function DashboardLayout() {
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [language, setLanguage] = useState("FR");
  const [notifications, setNotifications] = useState(
    [],
  );
  const [unreadCount, setUnreadCount] = useState(0);
  const [account, setAccount] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchDashboardData({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setNotifications(data?.notifications?.items ?? []);
          setUnreadCount(data?.notifications?.unreadCount ?? 0);
          setAccount(data?.user ?? null);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!isMobileOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsMobileOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileOpen]);

  const handleLogout = () => {
    navigate("/");
  };

  const markAllNotificationsRead = () => {
    markAllNotificationsReadApi();
    setUnreadCount(0);
    setNotifications((current) =>
      current.map((notification) => ({ ...notification, read: true })),
    );
  };

  const handleNotificationSelect = (notification) => {
    markNotificationRead(notification.id);
    if (!notification.read) setUnreadCount((count) => Math.max(0, count - 1));
    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id ? { ...item, read: true } : item,
      ),
    );
    navigate(notification.href ?? "/dashboard/notifications");
  };

  return (
    <div
      className={`dashboard-shell ${
        isCollapsed ? "" : "dashboard-shell--expanded"
      }`}
    >
      <Sidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onLogout={handleLogout}
      />

      <div className="dashboard-main-wrapper">
        <Topbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenMobileMenu={() => setIsMobileOpen(true)}
          language={language}
          onLanguageChange={setLanguage}
          notifications={notifications}
          unreadCount={unreadCount}
          userName={account?.fullName ?? ""}
          userRole={account?.roleLabel ?? ""}
          userInitials={account?.initials ?? ""}
          onMarkAllNotificationsRead={markAllNotificationsRead}
          onNotificationSelect={handleNotificationSelect}
          onViewAllNotifications={() => navigate("/dashboard/notifications")}
        />

        <main className="dashboard-content">
          <Outlet
            context={{
              searchQuery,
              setSearchQuery,
              notifications,
              markAllNotificationsRead,
              onNotificationSelect: handleNotificationSelect,
            }}
          />
        </main>
      </div>
    </div>
  );
}
