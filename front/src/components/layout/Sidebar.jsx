import { Fragment } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutGrid, Package, Plus, ClipboardList,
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
} from "lucide-react";
import { useLogout } from "../../hooks/useLogout";
import "./Sidebar.css";
import "./WorkspaceSidebarFix.css";

const NAV_ITEMS = [
  { to: "/dashboard/overview", label: "Vue d’ensemble", icon: LayoutGrid, end: true },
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
  {
    to: "/dashboard/messages",
    label: "Messages",
    icon: MessageSquare,
  },
  { to: "/dashboard/favorites", label: "Favoris", icon: Heart },
  { to: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { to: "/dashboard/reviews", label: "Mes avis", icon: Star },
  {
    to: "/dashboard/claims",
    label: "Réclamations",
    icon: AlertCircle,
  },
  { to: "/dashboard/settings", label: "Paramètres", icon: Settings },
];

const PARTNER_NAV = [
  { to: "/partner/overview", label: "Vue d’ensemble", icon: LayoutGrid, end: true },
  { to: "/partner/annonces", label: "Mes annonces", icon: Package },
  { to: "/partner/ajouter-annonce", label: "Ajouter un équipement", icon: Plus },
  { to: "/partner/demandes", label: "Demandes reçues", icon: ClipboardList },
  { to: "/partner/history", label: "Historique", icon: History },
  { to: "/partner/notifications", label: "Notifications", icon: Bell },
  { to: "/partner/claims", label: "Réclamations", icon: AlertCircle },
  { to: "/partner/settings", label: "Profil", icon: Settings },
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
  "/partner/notifications": "Compte et assistance",
};

export default function Sidebar({
  role = "client",
  open,
  onSelect,
  isCollapsed,
  isMobileOpen,
  onCloseMobile,
  onMouseEnter,
  onMouseLeave,
  onLogout,
  logoutBusy = false,
}) {
  const fallbackLogout = useLogout();
  const items = role === "partner" ? PARTNER_NAV : NAV_ITEMS;
  const mobileOpen = isMobileOpen ?? open ?? false;
  const collapsed = isCollapsed ?? (open === undefined);
  const closeMobile = onCloseMobile ?? onSelect;
  const logout = onLogout ?? fallbackLogout.logout;
  const busy = onLogout ? logoutBusy : fallbackLogout.busy;
  const className = [
    "dashboard-sidebar",
    role === "partner" && "dashboard-sidebar--partner",
    collapsed && "dashboard-sidebar--collapsed",
    mobileOpen && "dashboard-sidebar--mobile-open",
  ].filter(Boolean).join(" ");

  return (
    <>
      {mobileOpen && isMobileOpen !== undefined && (
        <div className="sidebar-backdrop" onClick={closeMobile} aria-hidden="true" />
      )}
      <aside
        id="workspace-sidebar"
        className={className}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      >
        <nav className="sidebar__nav" aria-label="Rubriques de mon espace">
          {items.map(({ to, label, icon: Icon, end, badge }) => (
            <Fragment key={to}>
              {sections[to] && <p className="atelier-nav-label">{sections[to]}</p>}
              <NavLink
                to={to}
                end={end}
                onClick={closeMobile}
                title={collapsed ? label : undefined}
                className={({ isActive }) =>
                  isActive ? "sidebar__link sidebar__link--active" : "sidebar__link"
                }
              >
                <Icon size={19} strokeWidth={2} aria-hidden="true" />
                <span className="sidebar__link-label">{label}</span>
                {badge > 0 && <span className="sidebar__badge">{badge}</span>}
              </NavLink>
            </Fragment>
          ))}
        </nav>
        {(onLogout || isCollapsed !== undefined) && (
          <div className="sidebar__footer">
            <button type="button" className="sidebar__logout-btn" onClick={logout}
              disabled={busy} title={collapsed ? "Déconnexion" : undefined}>
              <LogOut size={19} aria-hidden="true" />
              <span className="sidebar__logout-label">Déconnexion</span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
