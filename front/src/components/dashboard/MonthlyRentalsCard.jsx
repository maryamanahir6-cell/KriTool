import "./MonthlyRentalsCard.css";
import "./Card.css";

function getCount(value) {
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, count) : 0;
}

export default function MonthlyRentalsCard({ monthlyRentals = [] }) {
  const maxCount = Math.max(
    1,
    ...monthlyRentals.flatMap((month) => [
      getCount(month.reservations),
      getCount(month.rentals),
    ]),
  );

  return (
    <article
      className="card monthly-rentals-card"
      aria-labelledby="monthly-rentals-heading"
    >
      <div className="card__header">
        <div>
          <h2 id="monthly-rentals-heading" className="card__title">
            Évolution de mon activité
          </h2>
          <p className="monthly-rentals-card__hint">
            Réservations et locations par mois
          </p>
        </div>
        <div className="monthly-rentals-card__legend" aria-label="Légende">
          <span>
            <i className="monthly-rentals-card__legend-dot monthly-rentals-card__legend-dot--reservations" />
            Réservations
          </span>
          <span>
            <i className="monthly-rentals-card__legend-dot monthly-rentals-card__legend-dot--rentals" />
            Locations
          </span>
        </div>
      </div>

      {monthlyRentals.length === 0 ? (
        <p className="monthly-rentals-card__empty">
          Les statistiques mensuelles apparaîtront ici.
        </p>
      ) : (
        <div
          className="monthly-rentals-chart"
          role="img"
          aria-label="Graphique mensuel des réservations et locations"
        >
          {monthlyRentals.map((month) => {
            const reservations = getCount(month.reservations);
            const rentals = getCount(month.rentals);
            const reservationHeight = (reservations / maxCount) * 100;
            const rentalHeight = (rentals / maxCount) * 100;

            return (
              <div
                className="monthly-rentals-chart__month"
                key={month.month}
                aria-label={`${month.month} : ${reservations} réservations, ${rentals} locations`}
              >
                <div className="monthly-rentals-chart__bars">
                  <span
                    className="monthly-rentals-chart__bar monthly-rentals-chart__bar--reservations"
                    style={{ height: `${reservationHeight}%` }}
                    title={`${reservations} réservations`}
                  />
                  <span
                    className="monthly-rentals-chart__bar monthly-rentals-chart__bar--rentals"
                    style={{ height: `${rentalHeight}%` }}
                    title={`${rentals} locations`}
                  />
                </div>
                <span className="monthly-rentals-chart__label">
                  {month.month}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
