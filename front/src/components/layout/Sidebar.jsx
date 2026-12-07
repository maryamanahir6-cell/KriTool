import { Link, NavLink } from "react-router-dom";
import {
  AlertCircle,
  Bell,
  CalendarDays,
  CreditCard,
  History,
  LayoutGrid,
  LogOut,
  UserRound,
} from "lucide-react";
import { useLogout } from "../../hooks/useLogout";

const NAV_SECTIONS = [
  {
    label: "Locations",
    items: [
      { to: "/dashboard/reservations", label: "Mes réservations", icon: CalendarDays },
      { to: "/dashboard/history", label: "Historique", icon: History },
    ],
  },
  {
    label: "Paiements et assistance",
    items: [
      { to: "/dashboard/payments", label: "Mes paiements", icon: CreditCard },
      { to: "/dashboard/claims", label: "Réclamations", icon: AlertCircle },
    ],
  },
  {
    label: "Compte",
    items: [
      { to: "/dashboard/notifications", label: "Notifications", icon: Bell },
      { to: "/dashboard/settings", label: "Profil", icon: UserRound },
    ],
  },
];

export default function Sidebar() {
  const { logout, busy } = useLogout();

  return (
    <nav id="workspace-sidebar" className="dashboard-sidebar" aria-label="Navigation de l'espace client">
      <div className="sidebar__nav">
        <NavLink
          to="/dashboard/overview"
          end
          className={({ isActive }) => isActive ? "sidebar__link sidebar__link--active" : "sidebar__link"}
        >
          <LayoutGrid size={19} strokeWidth={2} aria-hidden="true" />
          <span className="sidebar__link-label">Vue d’ensemble</span>
        </NavLink>

        {NAV_SECTIONS.map((section) => (
          <div className="sidebar__section" key={section.label}>
            <h2 className="sidebar__section-title">{section.label}</h2>
            <div className="sidebar__section-items">
              {section.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) => isActive ? "sidebar__link sidebar__link--active" : "sidebar__link"}
                >
                  <Icon size={19} strokeWidth={2} aria-hidden="true" />
                  <span className="sidebar__link-label">{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="sidebar__footer">
        <button type="button" className="sidebar__logout-btn" onClick={logout} disabled={busy}>
          <LogOut size={19} aria-hidden="true" />
          <span className="sidebar__logout-label">Déconnexion</span>
        </button>
      </div>
    </nav>
  );
}
