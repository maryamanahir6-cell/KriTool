import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUpRight, MapPin, Tag, Wrench } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import type { AnnonceRecherche } from "../../annonces/annonces.types";
import { formatPrixMAD, trouverAnnonceParId, useRechercheAnnonces } from "../../catalogue/useRechercheAnnonces";
import GaleriePhotos, { extrairePhotosObjet } from "../../../components/common/GaleriePhotos";
import { RechercheOutils } from "../components/Hero";

const prixMAD = new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD" });
const ExplorerMap = lazy(() => import("../../catalogue/components/ExplorerMap"));

function CarteEquipement({ annonce }: { annonce: AnnonceRecherche }) {
  const photos = extrairePhotosObjet(annonce);
  return (
    <article
      key={annonce.annonce_id}
      className="hero-result-card"
    >
      <div className="hero-result-card__media">
        <GaleriePhotos
          photos={photos}
          alt={annonce.nom}
          compact
          fallback={
            <div
              className="hero-result-card__placeholder"
              aria-hidden="true"
            >
              <Wrench size={26} />
            </div>
          }
        />
        {annonce.categorie && (
          <span className="hero-result-card__badge">
            <Tag size={12} aria-hidden="true" />
            {annonce.categorie}
          </span>
        )}
      </div>
      <div className="hero-result-card__body">
        <h3>{annonce.nom}</h3>
        <p className="hero-result-card__meta">
          <MapPin size={14} aria-hidden="true" />
          <span>{annonce.ville || "Maroc"}</span>
        </p>
        {annonce.description && (
          <p className="hero-result-card__desc">
            {annonce.description}
          </p>
        )}
        <div className="hero-result-card__footer">
          <strong>
            {formatPrixMAD(annonce.prix_par_jour)}{" "}
            <span>/ jour</span>
          </strong>
          <Link
            to={`/equipement/${annonce.annonce_id}`}
            state={{ annonce }}
            className="hero-result-card__link"
          >
            Voir la fiche{" "}
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function ExplorerPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { filtres, villes, categories, optionsError, statut, annonces, pagination, erreur, retry } = useRechercheAnnonces();
  const [form, setForm] = useState(filtres);
  const [selection, setSelection] = useState<AnnonceRecherche | null>(null);
  const resultatsRef = useRef<HTMLElement>(null);
  const focusId = Number(params.get("annonce") ?? location.state?.focusAnnonceId);

  useEffect(() => setForm(filtres), [filtres]);

  useEffect(() => {
    if (!Number.isSafeInteger(focusId) || focusId < 1) return;
    const controller = new AbortController();
    trouverAnnonceParId(focusId, controller.signal)
      .then(annonce => { if (!controller.signal.aborted) setSelection(annonce); })
      .catch(() => { if (!controller.signal.aborted) setSelection(null); });
    return () => controller.abort();
  }, [focusId]);

  useEffect(() => {
    if (statut !== "chargement" && (location.hash === "#hero-results-title" || location.hash === "#carte")) {
      resultatsRef.current?.scrollIntoView({ block: "start" });
    }
  }, [location.hash, statut]);

  function rechercher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = new URLSearchParams();
    if (form.q.trim()) query.set("q", form.q.trim());
    if (form.ville) query.set("ville", form.ville);
    if (form.categorieId) query.set("categorie_id", form.categorieId);
    if (form.prixMax) query.set("prix_max", form.prixMax);
    if (query.toString() !== params.toString() || focusId > 0) {
      navigate({ pathname: "/explorer", search: query.toString() });
    } else {
      retry();
    }
  }

  function afficherPage(page: number) {
    const suivants = new URLSearchParams(params);
    if (page === 1) suivants.delete("page");
    else suivants.set("page", String(page));
    setParams(suivants);
  }

  const annonceCible = selection?.annonce_id === focusId ? selection : null;
  const visibles = annonceCible ? [annonceCible] : annonces;

  return (
    <>
      <section className="hero hero--explorer">
        <div className="hero-container">
          <div className="hero-copy">
            <h1 className="hero-title">Explorer les équipements</h1>
            <p className="hero-description">Trouvez un outil à louer par nom, ville ou catégorie.</p>
          </div>
          <RechercheOutils form={form} setForm={setForm} options={{ villes, categories }} onSubmit={rechercher} />
          {optionsError && <p className="hero-filter-error" role="alert">{optionsError}</p>}
        </div>
      </section>

      <section className="hero-results" ref={resultatsRef} aria-labelledby="hero-results-title">
        <h2 id="hero-results-title">Résultats de recherche</h2>
        {statut === "chargement" && <p role="status">Recherche en cours…</p>}
        {erreur && <div role="alert"><p>{erreur}</p><button type="button" className="kt-button" onClick={retry}>Réessayer</button></div>}
        {statut === "succes" && (
          <p role="status">{visibles.length ? (annonceCible ? 1 : pagination?.total ?? visibles.length) + " annonce(s)" : "Aucune annonce ne correspond à votre recherche."}</p>
        )}
        {visibles.length > 0 && (
          <>
            <Suspense fallback={<p role="status">Chargement de la carte…</p>}>
              <ExplorerMap annonces={visibles} prixFormatter={prixMAD} />
            </Suspense>
            <div className="hero-results-grid">
              {visibles.map(annonce => <CarteEquipement key={annonce.annonce_id} annonce={annonce} />)}
            </div>
          </>
        )}
        {!annonceCible && pagination && pagination.last_page > 1 && (
          <nav className="hero-pagination" aria-label="Pages des résultats">
            <button type="button" disabled={statut === "chargement" || pagination.current_page <= 1}
              onClick={() => afficherPage(pagination.current_page - 1)}>Précédent</button>
            <span>Page {pagination.current_page} / {pagination.last_page}</span>
            <button type="button" disabled={statut === "chargement" || pagination.current_page >= pagination.last_page}
              onClick={() => afficherPage(pagination.current_page + 1)}>Suivant</button>
          </nav>
        )}
      </section>
    </>
  );
}
