import { useRef } from "react";
import { Menu, Search, Bell, ChevronDown } from "lucide-react";

export default function Topbar({
  searchQuery,
  onSearchChange,
  onOpenMobileMenu,
  language = "FR",
  onLanguageChange,
  unreadCount = 1,
  userName = "Yasmine Mansouri",
  userRole = "Client",
  userInitials = "YM",
}) {
  const searchInputRef = useRef(null);

  return (
    <header className="dashboard-topbar">
      <div className="topbar__left">
        <button
          type="button"
          className="topbar__mobile-btn"
          onClick={onOpenMobileMenu}
          aria-label="Ouvrir le menu de navigation"
        >
          <Menu size={20} />
        </button>

        <div className="topbar__search">
          <Search
            size={16}
            className="topbar__search-icon"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="search"
            className="topbar__search-input"
            placeholder="Rechercher..."
            aria-label="Rechercher dans le tableau de bord"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      <div className="topbar__actions">
        <select
          className="topbar__lang-select"
          aria-label="Choisir la langue"
          value={language}
          onChange={(e) => onLanguageChange?.(e.target.value)}
        >
          <option value="FR">FR</option>
          <option value="AR">AR</option>
        </select>

        <button
          type="button"
          className="topbar__icon-btn"
          aria-label={`Notifications (${unreadCount} non lue${unreadCount > 1 ? "s" : ""})`}
          title="Notifications"
        >
          <Bell size={17} />
          {unreadCount > 0 && (
            <span className="topbar__notif-badge">{unreadCount}</span>
          )}
        </button>

        <button
          type="button"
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
        </button>
      </div>
    </header>
  );
}
