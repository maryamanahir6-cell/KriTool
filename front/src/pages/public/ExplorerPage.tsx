import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FilterX, MapPin, Search, Tag, Wallet } from 'lucide-react';
import type { AnnonceRecherche } from '../../features/annonces/annonces.types';
import CarteAnnonceDetail from '../../features/catalogue/CarteAnnonceDetail';
import CarteAnnoncesLeaflet from '../../features/catalogue/CarteAnnoncesLeaflet';
import { formatPrixMAD, useRechercheAnnonces } from '../../features/catalogue/useRechercheAnnonces';
import './ExplorerPage.css';

const PRICE_PRESETS = ['50', '100', '150', '250'];

export default function ExplorerPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { hash } = location;
  const focusAnnonce = (location.state as { focusAnnonce?: AnnonceRecherche } | null)?.focusAnnonce ?? null;
  const {
    filtres,
    villes,
    categories,
    optionsError,
    statut,
    pagination,
    annonces,
    erreur,
    updateFiltres,
    resetFiltres,
    retry,
  } = useRechercheAnnonces();

  const [qInput, setQInput] = useState(filtres.q);
  const [prixMaxInput, setPrixMaxInput] = useState(filtres.prixMax);
  const [selectedAnnonceId, setSelectedAnnonceId] = useState<number | null>(null);
  const [hoveredAnnonceId, setHoveredAnnonceId] = useState<number | null>(null);
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [focusMapOnly, setFocusMapOnly] = useState(Boolean(focusAnnonce));

  const initialFiltresRef = useRef(filtres);
  const mapAnnonces = focusMapOnly && focusAnnonce ? [focusAnnonce] : annonces;

  const resultsRef = useRef<HTMLElement | null>(null);
  const mapWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setQInput(filtres.q);
  }, [filtres.q]);

  useEffect(() => {
    setPrixMaxInput(filtres.prixMax);
  }, [filtres.prixMax]);

  useEffect(() => {
    const initial = initialFiltresRef.current;
    const filtersChanged = initial.q !== filtres.q
      || initial.ville !== filtres.ville
      || initial.categorieId !== filtres.categorieId
      || initial.prixMax !== filtres.prixMax
      || initial.tri !== filtres.tri
      || initial.page !== filtres.page;
    if (filtersChanged) setFocusMapOnly(false);
  }, [filtres]);

  // Mise à jour automatique de la recherche et de la carte lors de la saisie texte / prix max
  useEffect(() => {
    const trimmedQ = qInput.trim();
    const trimmedPrix = prixMaxInput.trim();
    if (trimmedQ === filtres.q.trim() && trimmedPrix === filtres.prixMax) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      updateFiltres({
        q: qInput,
        prixMax: prixMaxInput.trim(),
      });
    }, 280);

    return () => window.clearTimeout(timer);
  }, [qInput, prixMaxInput, filtres.q, filtres.prixMax]);

  // Réinitialiser la sélection de marqueur quand les résultats changent
  useEffect(() => {
    setSelectedAnnonceId((prev) =>
      prev && annonces.some((item) => item.annonce_id === prev) ? prev : null,
    );
  }, [annonces]);

  useEffect(() => {
    if (hash === '#hero-results-title') {
      resultsRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }, [hash]);

  useEffect(() => {
    if (!focusAnnonce) return;
    setSelectedAnnonceId(focusAnnonce.annonce_id);
    const timer = window.setTimeout(() => mapWrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    return () => window.clearTimeout(timer);
  }, [focusAnnonce]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateFiltres({
      q: qInput,
      prixMax: prixMaxInput.trim(),
    });
  }

  function handleOpenFiche(annonce: AnnonceRecherche) {
    navigate(`/equipement/${annonce.annonce_id}`, { state: { annonce } });
  }

  function handleLocateOnMap(annonce: AnnonceRecherche) {
    setSelectedAnnonceId(annonce.annonce_id);
    mapWrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const hasActiveFilters = Boolean(
    filtres.q.trim()
      || filtres.ville
      || filtres.categorieId
      || filtres.prixMax
      || filtres.tri !== 'recent',
  );

  const selectedCategoryName = categories.find(
    (item) => String(item.id) === filtres.categorieId,
  )?.nom;

  const activeChipsNode = hasActiveFilters ? (
    <div className="kt-active-chips" aria-label="Filtres actifs">
      {filtres.q.trim() && (
        <button
          type="button"
          className="kt-active-chip"
          onClick={() => {
            setQInput('');
            updateFiltres({ q: '' });
          }}
        >
          Mot-clé : {filtres.q.trim()} ×
        </button>
      )}
      {filtres.ville && (
        <button
          type="button"
          className="kt-active-chip"
          onClick={() => updateFiltres({ ville: '' })}
        >
          Ville : {filtres.ville} ×
        </button>
      )}
      {filtres.categorieId && (
        <button
          type="button"
          className="kt-active-chip"
          onClick={() => updateFiltres({ categorieId: '' })}
        >
          Catégorie : {selectedCategoryName ?? `#${filtres.categorieId}`} ×
        </button>
      )}
      {filtres.prixMax !== '' && (
        <button
          type="button"
          className="kt-active-chip"
          onClick={() => {
            setPrixMaxInput('');
            updateFiltres({ prixMax: '' });
          }}
        >
          Max : {formatPrixMAD(filtres.prixMax)}/j ×
        </button>
      )}
    </div>
  ) : null;

  return (
    <div className={`kt-explorer${isMapExpanded ? ' kt-explorer--map-expanded' : ''}`}>
      <section className="kt-explorer-hero">
        <div className="kt-explorer-hero__inner">
          <div className="kt-explorer-hero__copy">
            <p>
              Filtrez les annonces par ville, catégorie ou budget journalier, puis visualisez
              chaque outil disponible directement sur la carte.
            </p>
          </div>

          <form className="kt-explorer-filters" onSubmit={handleSubmit} aria-label="Filtres de recherche">
            <div className="kt-explorer-filters__grid">
              <label className="kt-filter-field kt-filter-field--search">
                <span>Outil, marque ou mot-clé</span>
                <div className="kt-filter-input">
                  <Search size={17} aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Rechercher un outil"
                    placeholder="Perceuse, Bosch, échelle…"
                    maxLength={100}
                    value={qInput}
                    onChange={(event) => setQInput(event.target.value)}
                  />
                </div>
              </label>

              <label className="kt-filter-field">
                <span>Ville</span>
                <div className="kt-filter-input">
                  <MapPin size={17} aria-hidden="true" />
                  <select
                    aria-label="Filtrer par ville"
                    value={filtres.ville}
                    onChange={(event) => updateFiltres({ ville: event.target.value })}
                  >
                    <option value="">Toutes les villes</option>
                    {villes.map((ville) => (
                      <option key={ville} value={ville}>
                        {ville}
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              <label className="kt-filter-field">
                <span>Catégorie</span>
                <div className="kt-filter-input">
                  <Tag size={17} aria-hidden="true" />
                  <select
                    aria-label="Filtrer par catégorie"
                    value={filtres.categorieId}
                    onChange={(event) => updateFiltres({ categorieId: event.target.value })}
                  >
                    <option value="">Toutes les catégories</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={String(cat.id)}>
                        {cat.nom}
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              <label className="kt-filter-field">
                <span>Prix max / jour</span>
                <div className="kt-filter-input">
                  <Wallet size={17} aria-hidden="true" />
                  <select
                    aria-label="Prix maximum par jour en MAD"
                    value={filtres.prixMax}
                    onChange={(event) => {
                      setPrixMaxInput(event.target.value);
                      updateFiltres({ prixMax: event.target.value });
                    }}
                  >
                    <option value="">Tous les prix</option>
                    {PRICE_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        ≤ {preset} MAD / jour
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              <div className="kt-explorer-filters__submit">
                <button type="submit" className="kt-explorer-btn-primary">
                  Rechercher
                </button>
              </div>
            </div>
          </form>

          {optionsError && (
            <p className="kt-explorer-options-error" role="alert">
              {optionsError}
            </p>
          )}
        </div>
      </section>

      <section
        ref={resultsRef}
        id="hero-results-title"
        className="kt-explorer-results"
        aria-label="Résultats et carte"
      >
        {erreur && (
          <div className="kt-explorer-error" role="alert">
            <p>{erreur}</p>
            <button type="button" onClick={retry}>
              Réessayer
            </button>
          </div>
        )}

        {/* Carte Leaflet affichant tous les objets retournés par la recherche */}
        <div ref={mapWrapRef} className="kt-explorer-map-block">
          <CarteAnnoncesLeaflet
            annonces={mapAnnonces}
            selectedAnnonceId={selectedAnnonceId}
            hoveredAnnonceId={hoveredAnnonceId}
            onSelectAnnonce={(annonce) => setSelectedAnnonceId(annonce.annonce_id)}
            onOpenFiche={handleOpenFiche}
            loading={statut === 'chargement'}
            expanded={isMapExpanded}
            onToggleExpand={() => setIsMapExpanded((value) => !value)}
            overlayChips={activeChipsNode}
          />
          <p className="kt-explorer-map-hint">
            Cliquez sur un marqueur de la carte pour afficher l’aperçu et ouvrir la fiche objet.
          </p>
        </div>

        {/* Cartes détaillées des objets affichées sous la carte */}
        <div className="kt-explorer-cards-block">
          {statut === 'chargement' && annonces.length === 0 ? (
            <div className="kt-explorer-skeletons" aria-busy="true" aria-label="Chargement des annonces">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="kt-skeleton-card" />
              ))}
            </div>
          ) : annonces.length > 0 ? (
            <div className="kt-explorer-cards-grid">
              {annonces.map((annonce) => (
                <CarteAnnonceDetail
                  key={annonce.annonce_id}
                  annonce={annonce}
                  isSelected={selectedAnnonceId === annonce.annonce_id}
                  onLocateOnMap={handleLocateOnMap}
                  onHover={setHoveredAnnonceId}
                />
              ))}
            </div>
          ) : (
            statut === 'succes' && (
              <div className="kt-explorer-empty">
                <FilterX size={34} aria-hidden="true" />
                <h3>Aucun équipement trouvé</h3>
                <p>Essayez d’élargir votre budget, de changer de ville ou de réinitialiser les filtres.</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="kt-explorer-btn-primary"
                    onClick={() => {
                      setQInput('');
                      setPrixMaxInput('');
                      resetFiltres();
                    }}
                  >
                    Voir tout le catalogue
                  </button>
                )}
              </div>
            )
          )}
        </div>

        {pagination && pagination.last_page > 1 && (
          <nav className="kt-explorer-pagination" aria-label="Pagination des résultats">
            <button
              type="button"
              disabled={pagination.current_page <= 1 || statut === 'chargement'}
              onClick={() => updateFiltres({ page: pagination.current_page - 1 }, { resetPage: false })}
            >
              Précédent
            </button>
            <span>
              Page {pagination.current_page} / {pagination.last_page}
            </span>
            <button
              type="button"
              disabled={pagination.current_page >= pagination.last_page || statut === 'chargement'}
              onClick={() => updateFiltres({ page: pagination.current_page + 1 }, { resetPage: false })}
            >
              Suivant
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
