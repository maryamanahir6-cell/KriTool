import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import "./DashboardAnimation.css";
import "./Card.css";

export default function DashboardAnimation({ onNewReservation }) {
  const videoRef = useRef(null);
  const [playbackError, setPlaybackError] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video || prefersReducedMotion || !("IntersectionObserver" in window)) {
      return;
    }

    let active = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          video.play().catch((error) => {
            if (active && error.name !== "AbortError") setPlaybackError(true);
          });
        } else {
          video.pause();
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(video);
    return () => {
      active = false;
      observer.disconnect();
      video.pause();
    };
  }, [prefersReducedMotion]);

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
        ref={videoRef}
        className="dashboard-animation__video"
        loop={!prefersReducedMotion}
        muted
        playsInline
        controls={prefersReducedMotion}
        preload="none"
        poster="/videos/craftsman-tool-logo-poster.webp"
        aria-hidden={!prefersReducedMotion}
        aria-label="Animation d'un artisan peignant le logo KriTool"
        onError={() => setPlaybackError(true)}
      >
        <source src="/videos/craftsman-tool-logo.mp4" type="video/mp4" />
        Votre navigateur ne prend pas en charge la lecture des vidéos.
      </video>
      {playbackError && (
        <p className="dashboard-animation__video-error" role="status">
          L’animation vidéo n’a pas pu être lue.
        </p>
      )}
    </article>
  );
}
