import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import "./DashboardAnimation.css";
import "./Card.css";

export default function DashboardAnimation({ onNewReservation }) {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = (event) => setPrefersReducedMotion(event.matches);

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  return (
    <article
      className="card dashboard-animation"
      aria-labelledby="dashboard-animation-heading"
    >
      <div className="dashboard-animation__content">
        <h2 id="dashboard-animation-heading" className="card__title">
          Votre boîte à outils, près de chez vous
        </h2>
        <p className="dashboard-animation__text">
          Louez le matériel qu’il vous faut près de chez vous et donnez vie à
          vos projets en quelques clics.
        </p>
        <button
          type="button"
          className="dashboard-animation__cta"
          onClick={onNewReservation}
        >
          <Plus size={16} aria-hidden="true" />
          Nouvelle réservation
        </button>
      </div>

      <video
        className="dashboard-animation__video"
        autoPlay={!prefersReducedMotion}
        loop={!prefersReducedMotion}
        muted
        playsInline
        controls={prefersReducedMotion}
        preload="metadata"
        poster="/videos/craftsman-tool-logo-poster.jpg"
        aria-label="Animation d'un artisan peignant le logo KriTool"
      >
        <source src="/videos/craftsman-tool-logo.mp4" type="video/mp4" />
        Votre navigateur ne prend pas en charge la lecture des vidéos.
      </video>
    </article>
  );
}
