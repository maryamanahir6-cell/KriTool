import { useEffect, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { useDashboardData } from "../../hooks/useDashboardData";
import { useLogout } from "../../hooks/useLogout";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import "./DashboardLayout.css";

export default function DashboardLayout() {
  const navigate = useNavigate();
  const dashboard = useDashboardData();
  const { logout, busy: logoutBusy, error: logoutError } = useLogout();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [language, setLanguage] = useState("FR");
  const [readNotificationIds, setReadNotificationIds] = useState([]);
  const user = dashboard.data?.user;
  const userName = user?.name || user?.firstName || user?.surnom || "Client";
  const userInitials =
    user?.initials ||
    userName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("");
  const notificationItems = dashboard.data?.notifications?.items;
  const notifications = Array.isArray(notificationItems)
    ? notificationItems.map((notification) => ({
        ...notification,
        read:
          notification.read || readNotificationIds.includes(notification.id),
      }))
    : [];
  const visibleUnread = notifications.filter(
    (notification) => !notification.read,
  ).length;
  const markedRead = Array.isArray(notificationItems)
    ? notificationItems.filter(
        (item) => !item.read && readNotificationIds.includes(item.id),
      ).length
    : 0;
  const serverUnread = dashboard.data?.notifications?.unreadCount;
  const unreadCount =
    typeof serverUnread === "number"
      ? Math.max(visibleUnread, serverUnread - markedRead)
      : visibleUnread;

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

  const markAllNotificationsRead = () => {
    setReadNotificationIds(
      notifications.map((notification) => notification.id),
    );
  };

  const handleNotificationSelect = (notification) => {
    setReadNotificationIds((current) => [
      ...new Set([...current, notification.id]),
    ]);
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
        onLogout={logout}
        logoutBusy={logoutBusy}
      />

      <div className="dashboard-main-wrapper">
        <Topbar
          userName={userName}
          userInitials={userInitials}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenMobileMenu={() => setIsMobileOpen(true)}
          language={language}
          onLanguageChange={setLanguage}
          notifications={notifications}
          unreadCount={unreadCount}
          onMarkAllNotificationsRead={markAllNotificationsRead}
          onNotificationSelect={handleNotificationSelect}
          onViewAllNotifications={() => navigate("/dashboard/notifications")}
        />

        <main className="dashboard-content">
          {logoutError && <p role="alert">{logoutError}</p>}
          <Outlet
            context={{
              dashboard,
              userName,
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
