import { Link } from "react-router-dom";
import { Wrench, Clock, MessageSquare, ArrowRight } from "lucide-react";
import "./ActiveRentalsCard.css";
import "../Card.css";

const DEFAULT_ACTIVE_RENTALS = [
  {
    id: "rent-1",
    toolName: "Perceuse à percussion Bosch GSB",
    ownerName: "Karim Atelier",
    returnLabel: "Retour demain à 18h00",
    dailyPrice: "90 MAD/j",
    urgent: true,
  },
  {
    id: "rent-2",
    toolName: "Tondeuse électrique 1800W",
    ownerName: "Youssef Jardinage",
    returnLabel: "Jusqu’au 6 déc.",
    dailyPrice: "130 MAD/j",
    urgent: false,
  },
  {
    id: "rent-3",
    toolName: "Échelle télescopique aluminium 3,8m",
    ownerName: "Nadia Brico",
    returnLabel: "Retrait prévu le 8 déc.",
    dailyPrice: "75 MAD/j",
    urgent: false,
  },
];

export default function ActiveRentalsCard({ rentals, onContactOwner }) {
  const items = Array.isArray(rentals) ? rentals : DEFAULT_ACTIVE_RENTALS;

  return (
    <article
      className="card active-rentals-card"
      aria-labelledby="active-rentals-heading"
    >
      <div className="card__header active-rentals__header">
        <div className="active-rentals__title-group">
          <h2
            id="active-rentals-heading"
            className="card__title active-rentals__title"
          >
            Suivi de mes locations
          </h2>
          <span className="active-rentals__count">{items.length}</span>
        </div>

        <Link
          to="/dashboard/active-rentals"
          className="card__action active-rentals__view-all"
        >
          <span>Voir tout</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="active-rentals__empty">
          Aucune location en cours pour le moment.
        </p>
      ) : (
        <ul className="active-rentals__list">
          {items.map((rental) => (
            <li key={rental.id} className="active-rental-item">
              <div className="active-rental-item__main">
                <div className="active-rental-item__photo">
                  {rental.imageUrl || rental.photoUrl ? (
                    <img
                      src={rental.imageUrl || rental.photoUrl}
                      alt={rental.toolName}
                      loading="lazy"
                    />
                  ) : (
                    <span
                      className="active-rental-item__icon"
                      aria-hidden="true"
                    >
                      <Wrench size={19} strokeWidth={2} />
                    </span>
                  )}
                </div>

                <div className="active-rental-item__info">
                  <h3 className="active-rental-item__tool">
                    {rental.toolName}
                  </h3>
                  <p className="active-rental-item__meta">
                    Loueur : <strong>{rental.ownerName}</strong>
                    {rental.dailyPrice ? ` • ${rental.dailyPrice}` : ""}
                  </p>
                </div>
              </div>

              <div className="active-rental-item__right">
                <span
                  className={`active-rental-item__deadline ${
                    rental.urgent
                      ? "active-rental-item__deadline--urgent"
                      : "active-rental-item__deadline--normal"
                  }`}
                >
                  <Clock size={13} aria-hidden="true" />
                  {rental.status ?? rental.returnLabel}
                </span>

                <button
                  type="button"
                  className="active-rental-item__contact-btn"
                  onClick={() => onContactOwner?.(rental)}
                  aria-label={`Contacter ${rental.ownerName} au sujet de ${rental.toolName}`}
                >
                  <MessageSquare size={15} aria-hidden="true" />
                  <span>Contacter</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
