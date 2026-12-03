import "./ProgressBarCard.css";
import "./Card.css";

const DEFAULT_BREAKDOWN = [
  { id: "completed", label: "Terminées", count: 24, color: "green" },
  { id: "in-progress", label: "En cours", count: 7, color: "blue" },
  { id: "pending", label: "En attente", count: 4, color: "orange" },
];

export default function ProgressBarCard({
  title = "Progression de mes locations",
  subtitle = "Vue d’ensemble",
  percentage = 69,
  goalLabel = "Locations menées à terme",
  breakdown = DEFAULT_BREAKDOWN,
}) {
  const safePercentage = Math.min(100, Math.max(0, Number(percentage) || 0));
  const total =
    breakdown.reduce((sum, item) => sum + (Number(item.count) || 0), 0) || 1;

  return (
    <article
      className="card progress-bar-card"
      aria-labelledby="progress-title"
    >
      <div className="card__header">
        <h2 id="progress-title" className="card__title">
          {title}
        </h2>
        {subtitle && (
          <span className="progress-bar-card__subtitle">{subtitle}</span>
        )}
      </div>

      <div className="progress-bar-card__summary">
        <p className="progress-bar-card__percent">{safePercentage}%</p>
        <p className="progress-bar-card__goal">{goalLabel}</p>
      </div>

      <div
        className="progress-bar__track progress-bar__track--main"
        role="progressbar"
        aria-label={goalLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={safePercentage}
      >
        <div
          className="progress-bar__fill progress-bar__fill--orange"
          style={{ width: `${safePercentage}%` }}
        />
      </div>

      <ul className="progress-bar-card__list">
        {breakdown.map((item) => {
          const count = Number(item.count ?? item.value) || 0;
          const share = Math.round((count / total) * 100);
          return (
            <li key={item.id ?? item.label} className="progress-bar-card__item">
              <div className="progress-bar-card__row">
                <span className="progress-bar-card__label">{item.label}</span>
                <span className="progress-bar-card__count">{count}</span>
              </div>
              <div className="progress-bar__track" aria-hidden="true">
                <div
                  className={`progress-bar__fill progress-bar__fill--${item.color ?? "orange"}`}
                  style={{ width: `${share}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
