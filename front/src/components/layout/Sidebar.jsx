import { Link, NavLink } from "react-router-dom";
import {
  AlertCircle,
  Bell,
  CalendarDays,
  ClipboardList,
  CreditCard,
  Handshake,
  LayoutGrid,
  LogOut,
  Package,
  Settings,
} from "lucide-react";
import { useLogout } from "../../hooks/useLogout";
import "./Sidebar.css";

const CLIENT_NAV_SECTIONS = [
  {
    title: "Locations",
    items: [
      {
        to: "/dashboard/reservations",
        label: "Mes réservations",
        icon: CalendarDays,
      },
    ],
  },
  {
    title: "Paiements et assistance",
    items: [
      { to: "/dashboard/payments", label: "Mes paiements", icon: CreditCard },
      {
        to: "/dashboard/claims",
        label: "Réclamations",
        icon: AlertCircle,
      },
    ],
  },
  {
    title: "Notifications",
    items: [
      {
        to: "/dashboard/notifications",
        label: "Mes notifications",
        icon: Bell,
      },
    ],
  },
];
const CLIENT_NAV_ITEMS = CLIENT_NAV_SECTIONS.flatMap(({ items }) => items);
const PARTNER_NAV_ITEMS = [
  { to: "/partner/overview", label: "Vue d’ensemble", icon: LayoutGrid },
  { to: "/partner/annonces", label: "Mes annonces", icon: Package },
  { to: "/partner/demandes", label: "Demandes reçues", icon: ClipboardList },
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
  profile,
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
  const navLabel = role === "partner" ? "Espace Partenaire" : "Espace Client";

  const sidebarClassName = [
    "dashboard-sidebar",
    isCollapsed && "dashboard-sidebar--collapsed",
    isMobileOpen && "dashboard-sidebar--mobile-open",
  ]
    .filter(Boolean)
    .join(" ");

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
          {role === "partner" ? (
            navItems.map((item) => (
              <SidebarLink
                key={item.to}
                item={item}
                isCollapsed={isCollapsed}
                onCloseMobile={onCloseMobile}
              />
            ))
          ) : (
            <>
              <SidebarLink
                item={{
                  to: "/dashboard/overview",
                  label: "Vue d’ensemble",
                  icon: LayoutGrid,
                }}
                isCollapsed={isCollapsed}
                onCloseMobile={onCloseMobile}
              />
              {CLIENT_NAV_SECTIONS.map(({ title, items }) => (
                <section className="sidebar__section" key={title}>
                  <h2 className="sidebar__section-title">{title}</h2>
                  <div className="sidebar__section-items">
                    {items.map((item) => (
                      <SidebarLink
                        key={item.to}
                        item={item}
                        isCollapsed={isCollapsed}
                        onCloseMobile={onCloseMobile}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </>
          )}
        </nav>

        <div className="sidebar__footer">
          <SidebarLink
            item={{
              to: "/dashboard/settings",
              label: "Profil",
              icon: Settings,
            }}
            isCollapsed={isCollapsed}
            onCloseMobile={onCloseMobile}
          />
          <Link
            className="sidebar__switch-btn"
            to={
              role === "partner"
                ? "/dashboard/overview"
                : canAccessPartner(profile)
                  ? "/partner/overview"
                  : "/devenirPartenaire"
            }
            onClick={onCloseMobile}
            title={
              isCollapsed
                ? role === "partner"
                  ? "Espace client"
                  : canAccessPartner(profile)
                    ? "Espace partenaire"
                    : "Devenir partenaire"
                : undefined
            }
          >
            <Handshake size={19} strokeWidth={2} aria-hidden="true" />
            <span className="sidebar__switch-label">
              {role === "partner"
                ? "Espace client"
                : canAccessPartner(profile)
                  ? "Espace partenaire"
                  : "Devenir partenaire"}
            </span>
          </Link>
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

function canAccessPartner(profile) {
  return (
    profile?.role === "partenaire" ||
    profile?.is_partenaire === true ||
    profile?.isPartner === true ||
    (Array.isArray(profile?.roles) && profile.roles.includes("partenaire"))
  );
}

function SidebarLink({ item, isCollapsed, onCloseMobile }) {
  const { to, label, icon: Icon, badge } = item;
  return (
    <NavLink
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
  );
}
