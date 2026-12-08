import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, CreditCard, MapPin, Tag, Wallet, Wrench } from 'lucide-react';
import HeroTools from './HeroTools';
import ExplorerMap from './ExplorerMap';
import './Hero.css';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

const prixMAD = new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'MAD',
});

async function lireApi(path, signal) {
    let reponse;
    try {
        reponse = await fetch(`${apiBase}${path}`, {
            headers: { Accept: 'application/json' },
            signal,
        });
    } catch (error) {
        if (signal.aborted) throw error;
        throw new Error('Impossible de joindre Laravel.');
    }

    if (!reponse.ok) {
        throw new Error(`Laravel a renvoyé une erreur HTTP ${reponse.status}.`);
    }
    if (!(reponse.headers.get('content-type') || '').includes('json')) {
        throw new Error('L’adresse API ne renvoie pas de JSON. Vérifie le proxy Vite et VITE_API_BASE_URL.');
    }

    return reponse.json();
}

export default function Hero({ explorer = false, categoriesPage = false }) {
    const { search } = useLocation();
    const navigate = useNavigate();
    const params = new URLSearchParams(explorer ? search : '');
    const q = params.get('q') || '';
    const villeUrl = params.get('ville') || '';
    const categorieUrl = params.get('categorie_id') || '';
    const prixMaxUrl = params.get('prix_max') || '';
    const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
    const [form, setForm] = useState({ q, ville: villeUrl, categorieId: categorieUrl, prixMax: prixMaxUrl });
    const [options, setOptions] = useState({ villes: [], categories: [], erreur: '' });
    const [resultats, setResultats] = useState({
        statut: explorer ? 'chargement' : 'initial', pagination: null, erreur: '',
    });
    const resultsRef = useRef(null);
    const showResults = useRef(false);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        setForm({ q, ville: villeUrl, categorieId: categorieUrl, prixMax: prixMaxUrl });
    }, [q, villeUrl, categorieUrl, prixMaxUrl]);

    useEffect(() => {
        const controller = new AbortController();
        Promise.allSettled([
            lireApi('/recherche/villes', controller.signal),
            lireApi('/recherche/categories', controller.signal),
        ]).then(([villes, categories]) => {
            if (controller.signal.aborted) return;
            const errors = [villes, categories].filter((result) => result.status === 'rejected');
            setOptions({
                villes: Array.isArray(villes.value) ? villes.value.filter(Boolean) : [],
                categories: Array.isArray(categories.value) ? categories.value : [],
                erreur: errors.length ? `Impossible de charger tous les filtres. ${errors[0].reason.message}` : '',
            });
        });
        return () => controller.abort();
    }, [retry]);

    useEffect(() => {
        if (!explorer) return undefined;
        const controller = new AbortController();
        const filtres = new URLSearchParams({ page: String(page) });
        if (q) filtres.set('q', q);
        if (villeUrl) filtres.set('ville', villeUrl);
        if (categorieUrl) filtres.set('categorie_id', categorieUrl);
        setResultats({ statut: 'chargement', pagination: null, erreur: '' });
        lireApi(`/recherche?${filtres}`, controller.signal)
            .then((pagination) => {
                if (controller.signal.aborted) return;
                if (!Array.isArray(pagination?.data)) {
                    throw new Error('La réponse de recherche ne contient pas la liste des annonces attendue.');
                }
                setResultats({ statut: 'succes', pagination, erreur: '' });
            })
            .catch((error) => {
                if (controller.signal.aborted) return;
                setResultats({
                    statut: 'erreur', pagination: null,
                    erreur: `Impossible de charger les annonces. ${error.message}`,
                });
            });
        return () => controller.abort();
    }, [explorer, q, villeUrl, categorieUrl, page, retry]);

    useEffect(() => {
        if (!explorer || resultats.statut === 'chargement') return;
        if (showResults.current || window.location.hash === '#hero-results-title') {
            resultsRef.current?.scrollIntoView({ block: 'start' });
            showResults.current = false;
        }
    }, [explorer, resultats]);

    function lancerRecherche(filtres, nextPage = 1) {
        const query = new URLSearchParams();
        if (filtres.q.trim()) query.set('q', filtres.q.trim());
        if (filtres.ville) query.set('ville', filtres.ville);
        if (filtres.categorieId) query.set('categorie_id', filtres.categorieId);
        if (filtres.prixMax) query.set('prix_max', filtres.prixMax);
        if (nextPage > 1) query.set('page', String(nextPage));
        const nextSearch = query.size ? `?${query}` : '';
        showResults.current = true;
        if (explorer && nextSearch === search && !categoriesPage) {
            setRetry((value) => value + 1);
            return;
        }
        navigate({ pathname: '/explorer', search: nextSearch, hash: '#hero-results-title' });
    }

    function handleSearch(event) {
        event.preventDefault();
        lancerRecherche(form);
    }

    const { statut, pagination, erreur } = resultats;

    return (
        <>
            <section className={explorer ? "hero hero--explorer" : "hero hero--home"}>
                <div className="hero-container">
                    {!explorer && <HeroTools />}
                    <div className="hero-copy">
                        <div className="hero-eyebrow">
                            <span className="eyebrow-line" />
                            <span className="eyebrow-icon" aria-hidden="true">◇</span>
                            <span>LOCATION LOCALE, PROJETS SANS LIMITES</span>
                        </div>

                        {explorer ? (
                            <>
                                <h1 className="hero-title">{categoriesPage ? 'Catégories d’outils' : 'Explorer les équipements'}</h1>
                                <p className="hero-description">
                                    {categoriesPage ? 'Choisis une catégorie pour filtrer les annonces.' : 'Trouvez un outil à louer par nom, ville ou catégorie.'}
                                </p>
                            </>
                        ) : (
                            <>
                                <h1 className="hero-title">
                                    Louez ce dont vous avez besoin.<br />
                                    <span>Créez ce que vous imaginez.</span>
                                </h1>

                                <p className="hero-description">
                                    Trouvez le bon équipement près de chez vous et louez en toute confiance
                                    <br className="desktop-break" />
                                    {' '}auprès de propriétaires vérifiés.
                                </p>
                            </>
                        )}
                    </div>

                    <form className="hero-search" onSubmit={handleSearch}>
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
                                onChange={(event) => setForm({ ...form, q: event.target.value })}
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
                                onChange={(event) => setForm({ ...form, ville: event.target.value })}
                            >
                                <option value="">Toutes les villes</option>
                                {options.villes.map((nom) => (
                                    <option key={nom} value={nom}>{nom}</option>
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
                                onChange={(event) => setForm({ ...form, categorieId: event.target.value })}
                            >
                                <option value="">Toutes les catégories</option>
                                {options.categories.map(({ id, nom }) => (
                                    <option key={id} value={id}>{nom}</option>
                                ))}
                            </select>
                        </div>

                        <div className="search-field">
                            <Wallet aria-hidden="true" />
                            <select
                                aria-label="Prix maximum"
                                value={form.prixMax}
                                onChange={(event) => setForm({ ...form, prixMax: event.target.value })}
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

                    {options.erreur && (
                        <p className="hero-filter-error" role="alert">{options.erreur}</p>
                    )}

                    <div className="hero-benefits" hidden={explorer}>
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

            {statut !== 'initial' && (
                <section className="hero-results" ref={resultsRef} aria-labelledby="hero-results-title">
                    <h2 id="hero-results-title">Résultats de recherche</h2>

                    {statut === 'chargement' && <p role="status">Recherche en cours…</p>}
                    {erreur && (
                        <div>
                            <p role="alert">{erreur}</p>
                            <button type="button" onClick={() => setRetry((value) => value + 1)}>Réessayer</button>
                        </div>
                    )}

                    {pagination && (
                        <>
                            <p role="status">
                                {pagination.total === 0
                                    ? 'Aucune annonce ne correspond à ta recherche.'
                                    : `${pagination.total} annonce(s) trouvée(s)`}
                            </p>

                            <ExplorerMap annonces={pagination.data} prixFormatter={prixMAD} />

                            <div className="hero-results-grid">
                                {pagination.data.map((annonce) => {
                                    const imageSrc = annonce.image_url || annonce.photo_url || annonce.image;
                                    return (
                                        <article key={annonce.annonce_id} className="hero-result-card">
                                            <div className="hero-result-card__media">
                                                {imageSrc ? (
                                                    <img src={imageSrc} alt={annonce.nom} loading="lazy" />
                                                ) : (
                                                    <div className="hero-result-card__placeholder" aria-hidden="true">
                                                        <Wrench size={26} />
                                                    </div>
                                                )}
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
                                                    <span>{annonce.ville || 'Maroc'}</span>
                                                </p>
                                                {annonce.description && (
                                                    <p className="hero-result-card__desc">{annonce.description}</p>
                                                )}
                                                <div className="hero-result-card__footer">
                                                    <strong>
                                                        {prixMAD.format(annonce.prix_par_jour)} <span>/ jour</span>
                                                    </strong>
                                                    <Link
                                                        to={`/equipement/${annonce.annonce_id}`}
                                                        className="hero-result-card__link"
                                                    >
                                                        Voir la fiche <ArrowUpRight size={15} aria-hidden="true" />
                                                    </Link>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>

                            {pagination.last_page > 1 && (
                                <nav className="hero-pagination" aria-label="Pages des résultats">
                                    <button
                                        type="button"
                                        disabled={pagination.current_page <= 1}
                                        onClick={() => lancerRecherche({ q, ville: villeUrl, categorieId: categorieUrl }, pagination.current_page - 1)}
                                    >
                                        Précédent
                                    </button>
                                    <span>Page {pagination.current_page} / {pagination.last_page}</span>
                                    <button
                                        type="button"
                                        disabled={pagination.current_page >= pagination.last_page}
                                        onClick={() => lancerRecherche({ q, ville: villeUrl, categorieId: categorieUrl }, pagination.current_page + 1)}
                                    >
                                        Suivant
                                    </button>
                                </nav>
                            )}
                        </>
                    )}
                </section>
            )}
        </>
    );
}