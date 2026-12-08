import { Fragment } from "react";
import { NavLink } from "react-router-dom";
import {
<<<<<<< HEAD
  LayoutGrid, Package, Plus, ClipboardList,
=======
  LayoutGrid,
>>>>>>> 8da15b1152e34de18e82a5cf6cd212cd5fd3cd47
  CalendarDays,
  PackageCheck,
  History,
  Bell,
  AlertCircle,
  Settings,
  LogOut,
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
<<<<<<< HEAD
  {
    to: "/dashboard/messages",
    label: "Messages",
    icon: MessageSquare,
  },
  { to: "/dashboard/favorites", label: "Favoris", icon: Heart },
=======
>>>>>>> 8da15b1152e34de18e82a5cf6cd212cd5fd3cd47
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
<<<<<<< HEAD
  { to: "/partner/settings", label: "Paramètres", icon: Settings },
];

export function getWorkspaceSection(role, pathname) {
  const items = role === "partner" ? PARTNER_NAV : NAV_ITEMS;
  return items.find(item => pathname === item.to || pathname.startsWith(item.to + "/"))?.label || "Vue d’ensemble";
}

const sections = {
  "/dashboard/reservations": "Locations",
  "/dashboard/messages": "Compte et assistance",
  "/partner/annonces": "Catalogue",
  "/partner/demandes": "Locations",
  "/partner/messages": "Compte et assistance",
};

export default function Sidebar({ role, open, onSelect }) {
  const items = role === "partner" ? PARTNER_NAV : NAV_ITEMS;

  return (
    <nav id="workspace-sidebar" className={"dashboard-sidebar" + (open ? " dashboard-sidebar--mobile-open" : "")} aria-label="Rubriques de mon espace">
      <div className="sidebar__nav">
        {items.map(({ to, label, icon: Icon, end }) => (
          <Fragment key={to}>
          {sections[to] && <p className="atelier-nav-label">{sections[to]}</p>}
          <NavLink
            onClick={onSelect}
            to={to}
            end={end}
            className={({ isActive }) => isActive ? "sidebar__link sidebar__link--active" : "sidebar__link"}
          >
            <Icon size={19} strokeWidth={2} aria-hidden="true" />
            <span className="sidebar__link-label">{label}</span>
          </NavLink>
          </Fragment>
        ))}
      </div>
    </nav>
=======
  { to: "/partner/settings", label: "Profil", icon: Settings },
];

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
  const collapsed = isCollapsed;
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
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        className={`dashboard-sidebar ${
          collapsed ? "dashboard-sidebar--collapsed" : ""
        } ${isMobileOpen ? "dashboard-sidebar--mobile-open" : ""}`}
      >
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
>>>>>>> 8da15b1152e34de18e82a5cf6cd212cd5fd3cd47
  );
}
