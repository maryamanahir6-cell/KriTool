import { CreditCard, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import HeroTools from "./HeroTools";
import "./Hero.css";

const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
  /\/+$/,
  "",
);

async function lireApi(path, signal) {
  let reponse;
  try {
    reponse = await fetch(`${apiBase}${path}`, {
      headers: { Accept: "application/json" },
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error("Impossible de joindre Laravel.");
  }

  if (!reponse.ok) {
    throw new Error(`Laravel a renvoyé une erreur HTTP ${reponse.status}.`);
  }
  if (!(reponse.headers.get("content-type") || "").includes("json")) {
    throw new Error(
      "L’adresse API ne renvoie pas de JSON. Vérifie le proxy Vite et VITE_API_BASE_URL.",
    );
  }

  return reponse.json();
}

export default function Hero() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ q: "", ville: "", categorieId: "", prixMax: "" });
  const [options, setOptions] = useState({
    villes: [],
    categories: [],
    erreur: "",
  });
  useEffect(() => {
    const controller = new AbortController();
    Promise.allSettled([
      lireApi("/recherche/villes", controller.signal),
      lireApi("/recherche/categories", controller.signal),
    ]).then(([villes, categories]) => {
      if (controller.signal.aborted) return;
      const errors = [villes, categories].filter(
        (result) => result.status === "rejected",
      );
      setOptions({
        villes: Array.isArray(villes.value) ? villes.value.filter(Boolean) : [],
        categories: Array.isArray(categories.value) ? categories.value : [],
        erreur: errors.length
          ? `Impossible de charger tous les filtres. ${errors[0].reason.message}`
          : "",
      });
    });
    return () => controller.abort();
  }, []);

  function handleSearch(event) {
    event.preventDefault();
    const query = new URLSearchParams();
    if (form.q.trim()) query.set("q", form.q.trim());
    if (form.ville) query.set("ville", form.ville);
    if (form.categorieId) query.set("categorie_id", form.categorieId);
    if (form.prixMax) query.set("prix_max", form.prixMax);
    navigate({ pathname: "/explorer", search: query.toString() });
  }

  return (
    <section className="hero hero--home">
      <div className="hero-container">
        <HeroTools />
        <div className="hero-copy">
          <div className="hero-eyebrow">
            <span className="eyebrow-line" />
            <span className="eyebrow-icon" aria-hidden="true">
              ◇
            </span>
            <span>LOCATION LOCALE, PROJETS SANS LIMITES</span>
          </div>

          <h1 className="hero-title">
            Louez ce dont vous avez besoin.
            <br />
            <span>Créez ce que vous imaginez.</span>
          </h1>

          <p className="hero-description">
            Trouvez le bon équipement près de chez vous et louez en toute
            confiance
            <br className="desktop-break" /> auprès de propriétaires
            vérifiés.
          </p>
        </div>

        <RechercheOutils form={form} setForm={setForm} options={options} onSubmit={handleSearch} />

        {options.erreur && (
          <p className="hero-filter-error" role="alert">
            {options.erreur}
          </p>
        )}

        <div className="hero-benefits">
          <div className="hero-benefit">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5l-8-3Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <span>Partenaires vérifiés</span>
          </div>

          <div className="hero-benefit">
            <CreditCard aria-hidden="true" />
            <span>Paiement direct et transparent</span>
          </div>

          <div className="hero-benefit">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <span>À proximité, partout au Maroc</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function RechercheOutils({ form, setForm, options, onSubmit }) {
  return (
    <form className="hero-search" onSubmit={onSubmit}>
      <div className="search-field search-tool">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m16 16 4 4" />
        </svg>
        <input
          type="search"
          aria-label="Outil ou marque"
          placeholder="Rechercher un outil, une marque..."
          maxLength={100}
          value={form.q}
          onChange={(event) =>
            setForm({ ...form, q: event.target.value })
          }
        />
      </div>

      <div className="search-field">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
        <select
          aria-label="Ville"
          value={form.ville}
          onChange={(event) =>
            setForm({ ...form, ville: event.target.value })
          }
        >
          <option value="">Toutes les villes</option>
          {options.villes.map((nom) => (
            <option key={nom} value={nom}>
              {nom}
            </option>
          ))}
        </select>
      </div>

      <div className="search-field">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 10h18M10 3v18" />
        </svg>
        <select
          aria-label="Catégorie"
          value={form.categorieId}
          onChange={(event) =>
            setForm({ ...form, categorieId: event.target.value })
          }
        >
          <option value="">Toutes les catégories</option>
          {options.categories.map(({ id, nom }) => (
            <option key={id} value={id}>
              {nom}
            </option>
          ))}
        </select>
      </div>

      <div className="search-field">
        <Wallet aria-hidden="true" />
        <select
          aria-label="Prix maximum"
          value={form.prixMax}
          onChange={(event) =>
            setForm({ ...form, prixMax: event.target.value })
          }
        >
          <option value="">Tous les prix</option>
          <option value="50">≤ 50 MAD / jour</option>
          <option value="100">≤ 100 MAD / jour</option>
          <option value="150">≤ 150 MAD / jour</option>
          <option value="250">≤ 250 MAD / jour</option>
        </select>
      </div>

      <button type="submit" className="hero-search-button">
        Rechercher <span aria-hidden="true">→</span>
      </button>
    </form>
  );
}
