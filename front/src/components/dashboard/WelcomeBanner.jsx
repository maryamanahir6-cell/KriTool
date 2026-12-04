import { Plus } from "lucide-react";
import "./WelcomeBanner.css";

export default function WelcomeBanner({
  userName = "Yasmine",
  onNewReservation,
  description = "Retrouvez vos réservations et suivez vos locations en un seul endroit.",
  actionLabel = "Nouvelle réservation",
  heading,
}) {
  const firstName = userName.trim().split(" ")[0] || "Yasmine";

  return (
    <section className="welcome-banner" aria-labelledby="welcome-heading">
      <div className="welcome-banner__content">
        <h1 id="welcome-heading" className="welcome-banner__title">
          <span aria-hidden="true">👋</span> {heading ?? `Bonjour, ${firstName}`}
        </h1>
        <p className="welcome-banner__subtitle">
          {description}
        </p>
      </div>

      <button
        type="button"
        className="welcome-banner__cta"
        onClick={onNewReservation}
      >
        <Plus size={16} aria-hidden="true" />
        {actionLabel}
      </button>
    </section>
  );
}
