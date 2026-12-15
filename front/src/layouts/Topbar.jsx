import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Bell, Menu, Moon, Sun } from "lucide-react";
import { Link } from "react-router-dom";
import NotificationPopover from "../shared/notifications/NotificationPopover";
import useTheme from "../shared/hooks/useTheme";
import logoMark from "../assets/logoKritool.webp?no-inline";

export default function Topbar({
  onOpenMobileMenu,
  mobileMenuOpen = false,
  notifications = [],
  notificationMode = "popover",
  unreadCount = 0,
  onMarkAllNotificationsRead,
  onNotificationSelect,
  onViewAllNotifications,
  profileTo = "/dashboard/settings",
  userName = "Client",
  userRole = "Client",
  userInitials = "CL",
}) {
  const notificationMenuRef = useRef(null);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const { darkMode, toggleTheme } = useTheme();

  useEffect(() => {
    if (!isNotificationsOpen) return undefined;

    const handlePointerDown = (event) => {
      if (!notificationMenuRef.current?.contains(event.target)) {
        setIsNotificationsOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setIsNotificationsOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isNotificationsOpen]);

  const handleNotificationSelect = (notification) => {
    setIsNotificationsOpen(false);
    onNotificationSelect?.(notification);
  };

  return (
    <header className="dashboard-topbar">
      <div className="topbar__left">
        <button
          type="button"
          className="topbar__mobile-btn"
          onClick={onOpenMobileMenu}
          aria-label="Ouvrir le menu"
          aria-expanded={mobileMenuOpen}
        >
          <Menu size={18} aria-hidden="true" />
        </button>
        <Link to="/?public=1" className="topbar__brand" aria-label="Retour à l'accueil">
          <span className="topbar__brand-icon"><img src={logoMark} alt="" width={72} height={72} /></span>
          <span className="topbar__brand-name">Kri<span>Tool</span></span>
        </Link>
      </div>
      <div className="topbar__actions">
        <Link
          to="/?public=1"
          className="topbar__home-link"
          aria-label="Retour au site"
          onClick={() => sessionStorage.setItem("kritool.publicOverride", "1")}
        >
          <span>Retour au site</span> <ArrowUpRight size={16} aria-hidden="true" />
        </Link>

        <button
          type="button"
          className="topbar__icon-btn"
          onClick={toggleTheme}
          aria-label={darkMode ? "Activer le mode clair" : "Activer le mode sombre"}
          title={darkMode ? "Activer le mode clair" : "Activer le mode sombre"}
        >
          {darkMode ? <Sun size={17} /> : <Moon size={17} />}
        </button>


        {notificationMode === "link" && <Link className="topbar__icon-btn" to="/partner/notifications" aria-label="Notifications"><Bell size={17} /></Link>}
        {notificationMode === "popover" && <div
          className="topbar__notification-menu"
          ref={notificationMenuRef}
        >
          <button
            type="button"
            className="topbar__icon-btn"
            onClick={() => setIsNotificationsOpen((open) => !open)}
            aria-label={`Notifications (${unreadCount} non lue${unreadCount > 1 ? "s" : ""})`}
            aria-expanded={isNotificationsOpen}
            aria-controls="topbar-notifications-popover"
            title="Notifications"
          >
            <Bell size={17} />
            {unreadCount > 0 && (
              <span className="topbar__notif-badge" aria-hidden="true" />
            )}
          </button>
          {isNotificationsOpen && (
            <NotificationPopover
              id="topbar-notifications-popover"
              notifications={notifications}
              unreadCount={unreadCount}
              onMarkAllRead={onMarkAllNotificationsRead}
              onSelect={handleNotificationSelect}
              onViewAll={() => {
                setIsNotificationsOpen(false);
                onViewAllNotifications?.();
              }}
            />
          )}
        </div>}

        {notificationMode === "hidden" ? (
          <span className="topbar__user">
            <span className="topbar__avatar">{userInitials}</span>
            <span className="topbar__user-text">{userName}</span>
          </span>
        ) : <Link
          to={profileTo}
          className="topbar__user"
          aria-label={`Profil de ${userName}`}
        >
          <span className="topbar__avatar" aria-hidden="true">
            {userInitials}
          </span>
          <span className="topbar__user-text">
            <span className="topbar__user-name">
              {userName}
            </span>
            <span className="topbar__user-role">{userRole}</span>
          </span>
        </Link>}
      </div>
    </header>
  );
}
