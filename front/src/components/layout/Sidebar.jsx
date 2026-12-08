import { Fragment } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutGrid, Package, Plus, ClipboardList, Sparkles,
  CalendarDays,
  MessageSquare,
  PackageCheck,
  History,
  Heart,
  Bell,
  Star,
  AlertCircle,
  Settings,
} from "lucide-react";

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
  { to: "/partner/active-rentals", label: "Locations en cours", icon: PackageCheck },
  { to: "/partner/history", label: "Historique", icon: History },
  { to: "/partner/messages", label: "Messages", icon: MessageSquare },
  { to: "/partner/notifications", label: "Notifications", icon: Bell },
  { to: "/partner/reviews", label: "Avis", icon: Star },
  { to: "/partner/claims", label: "Réclamations", icon: AlertCircle },
  { to: "/partner/premium", label: "Premium", icon: Sparkles },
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
  );
}
