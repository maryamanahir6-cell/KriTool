import "./StateCard.css";

export default function StateCard({
  title,
  value,
  subtitle,
  icon: Icon,
  variant = "blue",
  highlightSubtitle = false,
}) {
  return (
    <article className="stat-card">
      <div className="stat-card__content">
        <h3 className="stat-card__title">{title}</h3>
        <p className="stat-card__value">{value}</p>

        {subtitle && (
          <p
            className={`stat-card__subtitle ${
              highlightSubtitle ? "stat-card__subtitle--highlight" : ""
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>

      {Icon && (
        <span
          className={`stat-card__icon stat-card__icon--${variant}`}
          aria-hidden="true"
        >
          <Icon size={19} strokeWidth={2} />
        </span>
      )}
    </article>
  );
}
