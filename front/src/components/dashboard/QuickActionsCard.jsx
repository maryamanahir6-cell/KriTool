import { ArrowRight, CalendarDays, Heart, Search } from "lucide-react";
import { Link } from "react-router-dom";
import "./QuickActionsCard.css";
import "./Card.css";

const ACTIONS = [
  {
    to: "/",
    label: "Explorer le matériel",
    description: "Trouver l’outil qu’il vous faut",
    icon: Search,
  },
  {
    to: "/dashboard/reservations",
    label: "Mes réservations",
    description: "Consulter et suivre vos demandes",
    icon: CalendarDays,
  },
  {
    to: "/dashboard/favorites",
    label: "Mes favoris",
    description: "Retrouver les outils enregistrés",
    icon: Heart,
  },
];

export default function QuickActionsCard() {
  return (
    <article
      className="card quick-actions-card"
      aria-labelledby="quick-actions-heading"
    >
      <div className="card__header">
        <h2 id="quick-actions-heading" className="card__title">
          Accès rapides
        </h2>
      </div>

      <nav className="quick-actions-list" aria-label="Accès rapides">
        {ACTIONS.map(({ to, label, description, icon: Icon }) => (
          <Link className="quick-action" to={to} key={to}>
            <span className="quick-action__icon" aria-hidden="true">
              <Icon size={16} />
            </span>
            <span className="quick-action__text">
              <span className="quick-action__label">{label}</span>
              <span className="quick-action__description">{description}</span>
            </span>
            <ArrowRight
              className="quick-action__arrow"
              size={14}
              aria-hidden="true"
            />
          </Link>
        ))}
      </nav>
    </article>
  );
}
