import { ArrowUpRight, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { cities, favoriteAsset, tools } from "../../catalogue/catalogue.demo";
import "./AvailableFavoritesCard.css";
import "./Card.css";

export default function AvailableFavoritesCard({ favoriteIds = [] }) {
  const favorites = favoriteIds
    .map((id) => tools.find((tool) => tool.id === id))
    .filter(Boolean);

  return (
    <article
      className="card available-favorites-card"
      aria-labelledby="available-favorites-heading"
    >
      <div className="card__header">
        <h2
          id="available-favorites-heading"
          className="card__title available-favorites-card__title"
        >
          Vos favoris disponibles
        </h2>
        <Link
          className="available-favorites-card__all-link"
          to="/dashboard/favorites"
          aria-label="Voir tous mes favoris"
        >
          Voir tout <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>

      {favorites.length === 0 ? (
        <p className="available-favorites-card__empty">
          Aucun favori disponible pour le moment.
        </p>
      ) : (
        <ul className="available-favorites-list">
          {favorites.map((tool) => (
            <li key={tool.id}>
              <Link
                className="available-favorite"
                to={`/equipement/${tool.id}`}
                aria-label={`Voir ${tool.name[0]}, ${tool.price} MAD par jour, disponible à ${cities[tool.city][0]}`}
              >
                <span className="available-favorite__image">
                  <img
                    src={favoriteAsset(tool.image)}
                    alt=""
                    width={120}
                    height={120}
                    loading="lazy"
                  />
                </span>
                <span className="available-favorite__details">
                  <span className="available-favorite__name">
                    {tool.name[0]}
                  </span>
                  <span className="available-favorite__meta">
                    <MapPin size={11} aria-hidden="true" />
                    {cities[tool.city][0]} · {tool.price} MAD/j
                  </span>
                  <span className="available-favorite__status">
                    Disponible
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
