import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Bell, ChevronDown, LogOut } from "lucide-react";
import { Link } from "react-router-dom";
import NotificationPopover from "../notifications/NotificationPopover";
import logoMark from "../../assets/logoKritool.webp";
import { useLogout } from "../../hooks/useLogout";

export default function Topbar({
  searchQuery,
  onSearchChange,
  onOpenMobileMenu,
  mobileMenuOpen = false,
  language = "FR",
  onLanguageChange,
  notifications = [],
  unreadCount = 0,
  onMarkAllNotificationsRead,
  onNotificationSelect,
  onViewAllNotifications,
  profileTo = "/dashboard/settings",
  userName = "Yasmine Mansouri",
  userRole = "Client",
  userInitials = "YM",
}) {
  const searchInputRef = useRef(null);
  const notificationMenuRef = useRef(null);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const { logout, busy } = useLogout();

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
      <Link to="/" className="topbar__brand" aria-label="Retour à l'accueil">
        <span className="topbar__brand-icon"><img src={logoMark} alt="" /></span>
        <span className="topbar__brand-name">Kri<span>Tool</span></span>
      </Link>
      <div className="topbar__actions">
        <Link to="/" className="topbar__home-link">
          Retour au site <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
        <select
          className="topbar__lang-select"
          aria-label="Choisir la langue"
          value={language}
          onChange={(e) => onLanguageChange?.(e.target.value)}
        >
          <option value="FR">FR</option>
          <option value="AR">AR</option>
        </select>

        <div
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
              <span className="topbar__notif-badge">{unreadCount}</span>
            )}
          </button>
          {isNotificationsOpen && (
            <NotificationPopover
              id="topbar-notifications-popover"
              notifications={notifications}
              onMarkAllRead={onMarkAllNotificationsRead}
              onSelect={handleNotificationSelect}
              onViewAll={() => {
                setIsNotificationsOpen(false);
                onViewAllNotifications?.();
              }}
            />
          )}
        </div>

        <Link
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
              <ChevronDown size={14} aria-hidden="true" />
            </span>
            <span className="topbar__user-role">{userRole}</span>
          </span>
        </Link>
        <button type="button" className="topbar__logout-btn" onClick={logout} disabled={busy} aria-label="Déconnexion" title="Déconnexion">
          <LogOut size={19} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
