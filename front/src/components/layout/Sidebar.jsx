import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutGrid,
  CalendarDays,
  PackageCheck,
  History,
  Bell,
  AlertCircle,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Package,
  ClipboardList,
} from "lucide-react";
import { useLogout } from "../../hooks/useLogout";
import "./Sidebar.css";

const CLIENT_NAV_ITEMS = [
  { to: "/dashboard/overview", label: "Vue d’ensemble", icon: LayoutGrid },
  {
    to: "/dashboard/reservations",
    label: "Mes réservations",
    icon: CalendarDays,
  },
  {
    to: "/dashboard/active-rentals",
    label: "Locations en cours",
    icon: PackageCheck,
  },
  { to: "/dashboard/history", label: "Historique", icon: History },
  { to: "/dashboard/notifications", label: "Notifications", icon: Bell },
  {
    to: "/dashboard/claims",
    label: "Réclamations",
    icon: AlertCircle,
    badge: 1,
  },
  { to: "/dashboard/settings", label: "Profil", icon: Settings },
];

const PARTNER_NAV_ITEMS = [
  { to: "/partner/overview", label: "Vue d’ensemble", icon: LayoutGrid },
  { to: "/partner/annonces", label: "Mes annonces", icon: Package },
  { to: "/partner/demandes", label: "Demandes reçues", icon: ClipboardList },
  {
    to: "/partner/active-rentals",
    label: "Locations en cours",
    icon: PackageCheck,
  },
  { to: "/partner/history", label: "Historique", icon: History },
  { to: "/partner/notifications", label: "Notifications", icon: Bell },
  { to: "/partner/claims", label: "Réclamations", icon: AlertCircle },
  { to: "/partner/settings", label: "Profil", icon: Settings },
];

export default function Sidebar({
  role = "client",
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  onLogout,
  logoutBusy = false,
}) {
  const [localCollapsed, setLocalCollapsed] = useState(false);
  const fallbackLogout = useLogout();
  const collapsed = isCollapsed ?? localCollapsed;
  const toggleCollapse =
    onToggleCollapse ?? (() => setLocalCollapsed((value) => !value));
  const logout = onLogout ?? fallbackLogout.logout;
  const isLogoutBusy = onLogout ? logoutBusy : fallbackLogout.busy;
  const navItems = role === "partner" ? PARTNER_NAV_ITEMS : CLIENT_NAV_ITEMS;
  const navLabel =
    role === "partner"
      ? "Navigation de l’espace partenaire"
      : "Navigation de l’espace client";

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
        aria-label={navLabel}
        className={`dashboard-sidebar ${
          collapsed ? "dashboard-sidebar--collapsed" : ""
        } ${isMobileOpen ? "dashboard-sidebar--mobile-open" : ""}`}
      >
        <div className="sidebar__header">
          {!collapsed && <span className="sidebar__menu-label">Menu</span>}

          <button
            type="button"
            className="sidebar__collapse-btn"
            onClick={toggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Déplier le menu" : "Replier le menu"}
            title={collapsed ? "Déplier le menu" : "Replier le menu"}
          >
            {collapsed ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
          </button>
        </div>

        <nav className="sidebar__nav">
          {navItems.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onCloseMobile}
              title={collapsed ? label : undefined}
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
            onClick={logout}
            disabled={isLogoutBusy}
            title={collapsed ? "Déconnexion" : undefined}
          >
            <LogOut size={19} strokeWidth={2} aria-hidden="true" />
            <span className="sidebar__logout-label">Déconnexion</span>
          </button>
        </div>
      </aside>
    </>
  );
}
