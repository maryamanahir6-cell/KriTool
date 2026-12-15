import {
  ArrowUpRight,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { AnnonceRecherche } from "../annonces/annonces.types";
import {
  ETAT_LABELS,
  formatPrixMAD,
  resolveAnnoncePhoto,
  resolveFallbackAsset,
} from "./useRechercheAnnonces";
import "./CarteAnnonceDetail.css";

export interface CarteAnnonceDetailProps {
  annonce: AnnonceRecherche;
  isSelected?: boolean;
  onLocateOnMap?: (annonce: AnnonceRecherche) => void;
  onHover?: (annonceId: number | null) => void;
}

export default function CarteAnnonceDetail({
  annonce,
  isSelected = false,
  onLocateOnMap,
  onHover,
}: CarteAnnonceDetailProps) {
  const isPremium = Boolean(Number(annonce.premium));
  const note =
    annonce.note_moyenne != null ? Number(annonce.note_moyenne) : null;
  const ficheUrl = `/equipement/${annonce.annonce_id}`;
  const photos = [...new Set([annonce.photo, ...(annonce.photos ?? [])].filter((photo): photo is string => Boolean(photo)))];
  const imageSrc = resolveAnnoncePhoto(photos[0], annonce.categorie);
  const etatLabel = ETAT_LABELS[annonce.etat ?? ""] ?? annonce.etat;
  const marqueModele = [annonce.marque, annonce.modele]
    .filter(Boolean)
    .join(" ");

  return (
    <article
      className={`kt-result-card${isSelected ? " kt-result-card--selected" : ""}`}
      onMouseEnter={() => onHover?.(annonce.annonce_id)}
      onMouseLeave={() => onHover?.(null)}
    >
      <Link
        to={ficheUrl}
        state={{ annonce }}
        className="kt-result-card__media"
        aria-label={`Voir la fiche de ${annonce.nom}`}
      >
        <img
          src={imageSrc}
          alt={annonce.nom}
          loading="lazy"
          onError={(event) => {
            const target = event.currentTarget;
            if (target.dataset.fallbackApplied === imageSrc) return;
            const index = target.dataset.sourcePhoto === imageSrc ? Number(target.dataset.photoIndex ?? 0) + 1 : 1;
            target.dataset.sourcePhoto = imageSrc;
            target.dataset.photoIndex = String(index);
            if (photos[index]) {
              target.src = resolveAnnoncePhoto(photos[index], annonce.categorie);
              return;
            }
            target.dataset.fallbackApplied = imageSrc;
            target.src = resolveFallbackAsset(annonce.categorie);
          }}
        />

        <div className="kt-result-card__badges">
          {isPremium && (
            <span className="kt-result-badge kt-result-badge--premium">
              <Sparkles size={12} aria-hidden="true" /> Premium
            </span>
          )}
          {note !== null && Number.isFinite(note) && (
            <span
              className="kt-result-badge kt-result-badge--rating"
              aria-label={`Note ${note} sur 5`}
            >
              <Star size={12} aria-hidden="true" /> {note.toFixed(1)}
            </span>
          )}
        </div>
      </Link>

      <div className="kt-result-card__body">
        <div className="kt-result-card__tags">
          <span className="kt-result-tag">{annonce.categorie}</span>
          {etatLabel && (
            <span className="kt-result-tag kt-result-tag--etat">
              {etatLabel}
            </span>
          )}
        </div>

        <h3 className="kt-result-card__title">
          <Link to={ficheUrl} state={{ annonce }}>
            {annonce.nom}
          </Link>
        </h3>

        {marqueModele && (
          <p className="kt-result-card__brand">{marqueModele}</p>
        )}

        <dl className="kt-result-card__details">
          <div>
            <dt>
              <MapPin size={14} aria-hidden="true" /> Ville
            </dt>
            <dd>{annonce.ville}</dd>
          </div>
          <div>
            <dt>
              <ShieldCheck size={14} aria-hidden="true" /> Caution
            </dt>
            <dd>{formatPrixMAD(annonce.caution)}</dd>
          </div>
        </dl>

        <p className="kt-result-card__partner">
          Proposé par <strong>{annonce.partenaire}</strong>
        </p>

        <div className="kt-result-card__footer">
          <div className="kt-result-card__price">
            <strong>{formatPrixMAD(annonce.prix_par_jour)}</strong>
            <span> / jour</span>
          </div>

          <div className="kt-result-card__actions">
            {onLocateOnMap && (
              <button
                type="button"
                className="kt-result-card__map-btn"
                onClick={() => onLocateOnMap(annonce)}
                title="Centrer sur la carte"
              >
                <MapPin size={15} aria-hidden="true" /> Map
              </button>
            )}
            <Link
              to={ficheUrl}
              state={{ annonce }}
              className="kt-result-card__link"
            >
              Voir l'objet
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
