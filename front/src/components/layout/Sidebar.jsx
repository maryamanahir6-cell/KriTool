import { NavLink } from "react-router-dom";
import {
  LayoutGrid,
  CalendarDays,
  MessageSquare,
  PackageCheck,
  History,
  Heart,
  Bell,
  Star,
  AlertCircle,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import logoKritool from "../../assets/logoKritool.webp";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Vue d’ensemble", icon: LayoutGrid, end: true },
  {
    to: "/dashboard/reservations",
    label: "Mes réservations",
    icon: CalendarDays,
  },
  {
    to: "/dashboard/messages",
    label: "Messages",
    icon: MessageSquare,
  },
  {
    to: "/dashboard/active-rentals",
    label: "Locations en cours",
    icon: PackageCheck,
  },
  { to: "/dashboard/history", label: "Historique", icon: History },
  { to: "/dashboard/favorites", label: "Favoris", icon: Heart },
  { to: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { to: "/dashboard/reviews", label: "Mes avis", icon: Star },
  {
    to: "/dashboard/claims",
    label: "Réclamations",
    icon: AlertCircle,
    badge: 1,
  },
  { to: "/dashboard/settings", label: "Paramètres", icon: Settings },
];

export default function Sidebar({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  onLogout,
  logoutBusy = false,
}) {
  return (
    <>
      {isMobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Navigation de l’espace client"
        className={`dashboard-sidebar ${
          isCollapsed ? "dashboard-sidebar--collapsed" : ""
        } ${isMobileOpen ? "dashboard-sidebar--mobile-open" : ""}`}
      >
        <div className="sidebar__header">
          <NavLink
            to="/"
            className="sidebar__brand"
            aria-label="Retour à l’accueil KriTool"
          >
            <span className="sidebar__logo-wrap">
              <img src={logoKritool} alt="" className="sidebar__logo" />
            </span>
            <span className="sidebar__brand-name">KriTool</span>
          </NavLink>

          <button
            type="button"
            className="sidebar__collapse-btn"
            onClick={onToggleCollapse}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? "Déplier le menu" : "Replier le menu"}
            title={isCollapsed ? "Déplier le menu" : "Replier le menu"}
          >
            {isCollapsed ? (
              <ChevronRight size={16} />
            ) : (
              <ChevronLeft size={16} />
            )}
          </button>
        </div>

        <nav className="sidebar__nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onCloseMobile}
              title={isCollapsed ? label : undefined}
              className={({ isActive }) =>
                `sidebar__link ${isActive ? "sidebar__link--active" : ""}`
              }
            >
              <Icon size={19} strokeWidth={2} aria-hidden="true" />
              <span className="sidebar__link-label">{label}</span>
              {badge > 0 && <span className="sidebar__badge">{badge}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__footer">
          <button
            type="button"
            className="sidebar__logout-btn"
            onClick={onLogout}
            disabled={logoutBusy}
            title={isCollapsed ? "Déconnexion" : undefined}
          >
            <LogOut size={19} strokeWidth={2} aria-hidden="true" />
            <span className="sidebar__logout-label">Déconnexion</span>
          </button>
        </div>
      </aside>
    </>
  );
}
