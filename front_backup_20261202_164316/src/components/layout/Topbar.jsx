import { useRef } from "react";
import { Menu, Search, Moon, Sun, Bell } from "lucide-react";

export default function Topbar({
  searchQuery,
  onSearchChange,
  onOpenMobileMenu,
  isDark = false,
  onToggleTheme,
  language = "FR",
  onLanguageChange,
  unreadCount = 1,
  userInitials = "YM",
}) {
  const searchInputRef = useRef(null);

  const handleFocusSearch = () => {
    searchInputRef.current?.focus();
  };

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

      <span className="topbar__demo-badge">Données de démonstration</span>

      <div className="topbar__actions">
        <button
          type="button"
          className="topbar__icon-btn"
          onClick={handleFocusSearch}
          aria-label="Activer la barre de recherche"
          title="Rechercher"
        >
          <Search size={17} />
        </button>

        <button
          type="button"
          className="topbar__icon-btn"
          onClick={onToggleTheme}
          aria-label={
            isDark ? "Passer au thème clair" : "Passer au thème sombre"
          }
          title={isDark ? "Thème clair" : "Thème sombre"}
        >
          {isDark ? <Sun size={17} /> : <Moon size={17} />}
        </button>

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
          aria-label={`Notifications (${unreadCount} non lue)`}
          title="Notifications"
        >
          <Bell size={17} />
          {unreadCount > 0 && <span className="topbar__notif-dot" />}
        </button>

        <span
          className="topbar__avatar"
          title="Yasmine Mansouri"
          aria-label="Profil de Yasmine"
        >
          {userInitials}
        </span>
      </div>
    </header>
  );
}
