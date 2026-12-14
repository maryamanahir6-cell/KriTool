import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Bell,
  LayoutGrid,
  Package,
  Plus, History, Sparkles, Wallet,
  ClipboardList,
  CalendarDays,
  CreditCard,
  Handshake,
  LogOut,
  Settings,
} from "lucide-react";
import { useLogout } from "../shared/hooks/useLogout";
import { clearOnce } from "../shared/api/once";
import { switchWorkspaceRole } from "../features/auth/api/profileApi";
import { getSessionToken } from "../features/auth/sessionToken";
import BecomePartnerPage from "../features/public/pages/BecomePartnerPage";
import "./Sidebar.css";
import "./WorkspaceSidebarFix.css";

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
    title: "Paiements",
    items: [
      { to: "/dashboard/payments", label: "Paiements", icon: CreditCard },
    ],
  },
  {
    title: "Notifications",
    items: [
      {
        to: "/dashboard/notifications",
        label: "Notifications",
        icon: Bell,
      },
    ],
  },
  {
    title: "Support",
    items: [
      { to: "/dashboard/claims", label: "Réclamations", icon: AlertCircle },
    ],
  },
];
const partnerSections = [
  { title: "Catalogue", items: [
    { to: "/partner/annonces", label: "Mes annonces", icon: Package },
    { to: "/partner/ajouter-annonce", label: "Ajouter un équipement", icon: Plus },
  ] },
  { title: "Locations", items: [
    { to: "/partner/demandes", label: "Demandes reçues", icon: ClipboardList },
    { to: "/partner/history", label: "Historique", icon: History },
    { to: "/partner/paiements", label: "Suivi des paiements", icon: Wallet },
  ] },
  { title: "Suivi", items: [
    { to: "/partner/notifications", label: "Notifications", icon: Bell },
    { to: "/partner/claims", label: "Réclamations", icon: AlertCircle },
  ] },
];
const adminSections = [
  { title: "Gestion", items: [
    { to: "/admin/claims", label: "Réclamations", icon: AlertCircle },
    { to: "/admin/premium", label: "Demandes Premium", icon: Sparkles },
    { to: "/admin/revenus", label: "Revenus", icon: Wallet },
  ] },
];
const menus = {
  client: { base: "/dashboard", sections: CLIENT_NAV_SECTIONS, label: "Espace client" },
  partner: { base: "/partner", sections: partnerSections, label: "Espace partenaire" },
  admin: { base: "/admin", sections: adminSections, label: "Administration" },
};

export function getWorkspaceSection(role, pathname) {
  const { base, sections } = menus[role] ?? menus.client;
  if (pathname === base + "/settings") return "Profil";
  const item = sections.flatMap(section => section.items)
    .find(link => pathname === link.to || pathname.startsWith(link.to + "/"));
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
  const navigate = useNavigate();
  const fallbackLogout = useLogout();
  const [switchBusy, setSwitchBusy] = useState(false);
  const [switchError, setSwitchError] = useState("");
  const [activationOpen, setActivationOpen] = useState(false);
  const [workspaceProfile, setWorkspaceProfile] = useState(null);
  const currentProfile = workspaceProfile ?? profile;
  const mobileOpen = isMobileOpen ?? false;
  const closeMobile = onCloseMobile ?? (() => {});
  const logout = onLogout ?? fallbackLogout.logout;
  const isLogoutBusy = onLogout ? logoutBusy : fallbackLogout.busy;
  const { base, sections, label } = menus[role];
  const hasClientWorkspace =
    role === "client" || currentProfile?.roles?.includes("client");
  const needsWorkspaceSetup =
    role === "partner" && Boolean(profile) && !hasClientWorkspace;
  const switchTo =
    role === "partner"
      ? needsWorkspaceSetup
        ? "/partner/devenir-client"
        : "/dashboard/overview"
      : canAccessPartner(currentProfile)
        ? "/partner/overview"
        : "/devenirPartenaire";
  const switchLabel =
    role === "partner"
      ? needsWorkspaceSetup
        ? "Devenir client"
        : "Espace client"
      : canAccessPartner(currentProfile)
        ? "Espace partenaire"
        : "Devenir partenaire";
  const showSwitch = role === "client" || role === "partner";
  const needsPartnerActivation =
    role === "client" && !canAccessPartner(currentProfile);
  const needsPartnerSetup = needsPartnerActivation;

  async function handleWorkspaceSwitch(event) {
    if (role === "partner" && needsWorkspaceSetup) return;
    if (needsPartnerSetup) {
      event.preventDefault();
      setActivationOpen(true);
      return;
    }
    event.preventDefault();
    if (switchBusy) return;

    const token = getSessionToken();
    if (!token) {
      setSwitchError("Votre session a expiré. Reconnectez-vous.");
      return;
    }

    setSwitchBusy(true);
    setSwitchError("");
    try {
      await switchWorkspaceRole(token, role === "partner" ? "client" : "partenaire");
      clearOnce();
      navigate(switchTo);
    } catch (cause) {
      setSwitchError(
        cause instanceof Error
          ? cause.message
          : "Impossible de changer d’espace.",
      );
    } finally {
      setSwitchBusy(false);
    }
  }

  const sidebarClassName = [
    "dashboard-sidebar",

    isCollapsed && "dashboard-sidebar--collapsed",
    isMobileOpen && "dashboard-sidebar--mobile-open",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      {mobileOpen && isMobileOpen !== undefined && (
        <div
          className="sidebar-backdrop"
          onClick={closeMobile}
          aria-hidden="true"
        />
      )}
      {activationOpen && (
        <BecomePartnerPage
          targetRole={role === "partner" ? "client" : "partenaire"}
          onClose={() => setActivationOpen(false)}
          onActivated={setWorkspaceProfile}
        />
      )}
      <aside
        id="workspace-sidebar"
        className={sidebarClassName}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      >
        <nav className="sidebar__nav" aria-label={label}>
          <SidebarLink item={{ to: base + "/overview", label: "Vue d’ensemble", icon: LayoutGrid }}
            isCollapsed={isCollapsed} onCloseMobile={closeMobile} />
          {sections.map(section => (
            <section key={section.title} className="sidebar__section">
              <h2 className="sidebar__section-title">{section.title}</h2>
              <div className="sidebar__section-items">
                {section.items.map(item => <SidebarLink key={item.to} item={item}
                  isCollapsed={isCollapsed} onCloseMobile={closeMobile} />)}
              </div>
            </section>
          ))}
        </nav>
        <div className="sidebar__footer">
          {role !== "admin" && <SidebarLink item={{ to: base + "/settings", label: "Profil", icon: Settings }}
            isCollapsed={isCollapsed} onCloseMobile={closeMobile} />}
          {showSwitch && <Link
            className="sidebar__switch-btn"
            to={switchTo}
            onClick={(event) => {
              closeMobile();
              void handleWorkspaceSwitch(event);
            }}
            aria-label={switchLabel}
            aria-disabled={switchBusy}
            title={switchError || (isCollapsed ? switchLabel : undefined)}
          >
            <Handshake size={19} aria-hidden="true" />
            <span className="sidebar__switch-label">
              {switchBusy ? "Changement…" : switchLabel}
            </span>
          </Link>}
          {switchError && <p className="sidebar__switch-error" role="alert">{switchError}</p>}
          {fallbackLogout.error && <p role="alert">{fallbackLogout.error}</p>}
          <button
            type="button"
            className="sidebar__logout-btn"
            aria-label="Déconnexion"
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
      aria-label={label}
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
