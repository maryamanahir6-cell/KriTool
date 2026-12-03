import "./StateCard.css";

export default function StateCard({
  title,
  value,
  subtitle,
  icon: Icon,
  variant = "slate",
}) {
  return (
    <article className={`stat-tile stat-tile--${variant}`}>
      {Icon && (
        <span className="stat-tile__icon" aria-hidden="true">
          <Icon size={18} strokeWidth={2} />
        </span>
      )}
      <p className="stat-tile__value">{value}</p>
      <h3 className="stat-tile__title">{title}</h3>
      {subtitle && <p className="stat-tile__subtitle">{subtitle}</p>}
    </article>
  );
}
