import { NavLink } from "react-router-dom";
import {
  AlertCircle,
  Bell,
  CalendarDays,
  ClipboardList,
  History,
  LayoutGrid,
  LogOut,
  Package,
  PackageCheck,
  Settings,
} from "lucide-react";
import { useLogout } from "../../hooks/useLogout";
import "./Sidebar.css";

const CLIENT_NAV_ITEMS = [
  { to: "/dashboard/overview", label: "Vue d’ensemble", icon: LayoutGrid },
  { to: "/dashboard/reservations", label: "Mes réservations", icon: CalendarDays },
  { to: "/dashboard/active-rentals", label: "Locations en cours", icon: PackageCheck },
  { to: "/dashboard/history", label: "Historique", icon: History },
  { to: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { to: "/dashboard/claims", label: "Réclamations", icon: AlertCircle, badge: 1 },
  { to: "/dashboard/settings", label: "Profil", icon: Settings },
];

const PARTNER_NAV_ITEMS = [
  { to: "/partner/overview", label: "Vue d’ensemble", icon: LayoutGrid },
  { to: "/partner/annonces", label: "Mes annonces", icon: Package },
  { to: "/partner/demandes", label: "Demandes reçues", icon: ClipboardList },
  { to: "/partner/history", label: "Historique", icon: History },
  { to: "/partner/notifications", label: "Notifications", icon: Bell },
  { to: "/partner/claims", label: "Réclamations", icon: AlertCircle },
  { to: "/partner/settings", label: "Profil", icon: Settings },
];

export function getWorkspaceSection(role, pathname) {
  const navItems = role === "partner" ? PARTNER_NAV_ITEMS : CLIENT_NAV_ITEMS;
  const item = navItems.find(
    ({ to }) => pathname === to || pathname.startsWith(`${to}/`),
  );

  return item?.label ?? "Vue d’ensemble";
}

export default function Sidebar({
  role = "client",
  isCollapsed = true,
  isMobileOpen,
  onCloseMobile,
  onMouseEnter,
  onMouseLeave,
  onLogout,
  logoutBusy = false,
}) {
  const fallbackLogout = useLogout();
  const logout = onLogout ?? fallbackLogout.logout;
  const isLogoutBusy = onLogout ? logoutBusy : fallbackLogout.busy;
  const navItems = role === "partner" ? PARTNER_NAV_ITEMS : CLIENT_NAV_ITEMS;
  const navLabel = role === "partner"
    ? "Navigation de l’espace partenaire"
    : "Navigation de l’espace client";

  const sidebarClassName = [
    "dashboard-sidebar",
    isCollapsed && "dashboard-sidebar--collapsed",
    isMobileOpen && "dashboard-sidebar--mobile-open",
  ].filter(Boolean).join(" ");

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
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        className={sidebarClassName}
      >
        <nav className="sidebar__nav">
          {navItems.map(({ to, label, icon: Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onCloseMobile}
              title={isCollapsed ? label : undefined}
              className={({ isActive }) =>
                `sidebar__link${isActive ? " sidebar__link--active" : ""}`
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