import "./ProgressDonut.css";

const DEFAULT_BREAKDOWN = [
  { id: "completed", label: "Terminées", count: 24, color: "blue" },
  { id: "in-progress", label: "En cours", count: 7, color: "orange" },
  { id: "pending", label: "En attente", count: 4, color: "gray" },
];

// le percentage doit etre remplacer par la valeur réelle de progression
export default function ProgressDonut({
  title = "Satisfaction / Progression",
  subtitle = "Ce mois-ci",
  percentage = 78,
  goalLabel = "Objectif",
  breakdown = DEFAULT_BREAKDOWN,
}) {
  // Assurer que le pourcentage est compris entre 0 et 100
  const safePercentage = Math.min(100, Math.max(0, Number(percentage) || 0));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - safePercentage / 100);

  return (
    <article className="progress-card">
      <div className="progress-card__header">
        <h2 className="progress-card__title">{title}</h2>
        {subtitle && <p className="progress-card__subtitle">{subtitle}</p>}
      </div>

      <div className="progress-card__chart">
        <svg
          className="progress-donut__svg"
          width="148"
          height="148"
          viewBox="0 0 148 148"
          role="img"
          aria-label={`${goalLabel} atteint à ${safePercentage} %`}
        >
          <circle
            className="progress-donut__track"
            cx="74"
            cy="74"
            r={radius}
            fill="none"
            strokeWidth="14"
          />
          <circle
            className="progress-donut__fill"
            cx="74"
            cy="74"
            r={radius}
            fill="none"
            strokeWidth="14"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            transform="rotate(-90 74 74)"
          />
          <text
            x="74"
            y="71"
            textAnchor="middle"
            className="progress-donut__value"
          >
            {safePercentage}%
          </text>
          <text
            x="74"
            y="91"
            textAnchor="middle"
            className="progress-donut__label"
          >
            {goalLabel}
          </text>
        </svg>
      </div>

      <div className="progress-card__breakdown">
        {breakdown.map((item) => (
          <div key={item.id ?? item.label} className="progress-card__item">
            <span className="progress-card__item-label">
              <span
                className={`progress-card__dot progress-card__dot--${
                  item.color ?? "gray"
                }`}
                aria-hidden="true"
              />
              {item.label}
            </span>
            <p className="progress-card__item-value">
              {item.count ?? item.value}
            </p>
          </div>
        ))}
      </div>
    </article>
  );
}
