import { useEffect, useState } from 'react';
import './Hero.css';

const prixMAD = new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'MAD',
});

async function lireApi(url, signal) {
    const reponse = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal,
    });

    if (!reponse.ok) {
        throw new Error(`Erreur HTTP ${reponse.status}`);
    }

    return reponse.json();
}

export default function Hero() {
    const [outil, setOutil] = useState('');
    const [ville, setVille] = useState('');
    const [categorie, setCategorie] = useState('');

    const [options, setOptions] = useState({
        villes: [],
        categories: [],
        erreur: '',
    });

    const [recherche, setRecherche] = useState(null);
    const [resultats, setResultats] = useState({
        statut: 'initial',
        pagination: null,
        erreur: '',
    });

    useEffect(() => {
        const controller = new AbortController();

        Promise.all([
            lireApi('/api/recherche/villes', controller.signal),
            lireApi('/api/recherche/categories', controller.signal),
        ])
            .then(([villes, categories]) => {
                setOptions({
                    villes: villes.filter(Boolean),
                    categories,
                    erreur: '',
                });
            })
            .catch((erreur) => {
                if (erreur.name !== 'AbortError') {
                    setOptions({
                        villes: [],
                        categories: [],
                        erreur: `Impossible de charger les filtres. ${erreur.message}.`,
                    });
                }
            });

        return () => controller.abort();
    }, []);

    useEffect(() => {
        if (!recherche) return;

        const controller = new AbortController();
        const params = new URLSearchParams({
            page: String(recherche.page),
        });

        if (recherche.q) params.set('q', recherche.q);
        if (recherche.ville) params.set('ville', recherche.ville);
        if (recherche.categorieId) {
            params.set('categorie_id', recherche.categorieId);
        }

        lireApi(`/api/recherche?${params.toString()}`, controller.signal)
            .then((pagination) => {
                setResultats({ statut: 'succes', pagination, erreur: '' });
            })
            .catch((erreur) => {
                if (erreur.name !== 'AbortError') {
                    setResultats({
                        statut: 'erreur',
                        pagination: null,
                        erreur: `Impossible de charger les annonces. ${erreur.message}.`,
                    });
                }
            });

        return () => controller.abort();
    }, [recherche]);

    function lancerRecherche(filtres) {
        setResultats({ statut: 'chargement', pagination: null, erreur: '' });
        setRecherche(filtres);
    }

    function handleSearch(event) {
        event.preventDefault();

        lancerRecherche({
            q: outil.trim(),
            ville,
            categorieId: categorie,
            page: 1,
        });
    }

    const { statut, pagination, erreur } = resultats;

    return (
        <>
            <section className="hero">
                <div className="hero-container">
                    <div className="hero-eyebrow">
                        <span className="eyebrow-line" />
                        <span className="eyebrow-icon" aria-hidden="true">✧</span>
                        <span>LOCATION LOCALE, PROJETS SANS LIMITES</span>
                    </div>

                    <h1 className="hero-title">
                        Louez ce dont vous avez<br />
                        besoin.<br />
                        <span>Créez ce que vous<br />imaginez.</span>
                    </h1>

                    <p className="hero-description">
                        Trouvez le bon équipement près de chez vous et louez en toute confiance
                        <br className="desktop-break" />
                        {' '}auprès de propriétaires vérifiés.
                    </p>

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
                                value={outil}
                                onChange={(event) => setOutil(event.target.value)}
                            />
                        </div>

                        <div className="search-field">
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                                <circle cx="12" cy="10" r="2.5" />
                            </svg>
                            <select
                                aria-label="Ville"
                                value={ville}
                                onChange={(event) => setVille(event.target.value)}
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
                                value={categorie}
                                onChange={(event) => setCategorie(event.target.value)}
                            >
                                <option value="">Toutes les catégories</option>
                                {options.categories.map(({ id, nom }) => (
                                    <option key={id} value={id}>{nom}</option>
                                ))}
                            </select>
                        </div>

                        <button type="submit" className="hero-search-button">
                            Rechercher <span aria-hidden="true">→</span>
                        </button>
                    </form>

                    {options.erreur && (
                        <p className="hero-filter-error" role="alert">{options.erreur}</p>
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
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <circle cx="9" cy="8" r="4" />
                                <path d="M2 21v-2a7 7 0 0 1 14 0v2M17 4a4 4 0 0 1 0 8M22 21v-2a7 7 0 0 0-4-6" />
                            </svg>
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
                <section className="hero-results" aria-labelledby="hero-results-title">
                    <h2 id="hero-results-title">Résultats de recherche</h2>

                    {statut === 'chargement' && <p role="status">Recherche en cours…</p>}
                    {erreur && <p role="alert">{erreur}</p>}

                    {pagination && (
                        <>
                            <p role="status">
                                {pagination.total === 0
                                    ? 'Aucune annonce ne correspond à ta recherche.'
                                    : `${pagination.total} annonce(s) trouvée(s)`}
                            </p>

                            <div className="hero-results-grid">
                                {pagination.data.map((annonce) => (
                                    <article key={annonce.annonce_id} className="hero-result-card">
                                        <h3>{annonce.nom}</h3>
                                        <p>{annonce.ville} · {annonce.categorie}</p>
                                        <strong>
                                            {prixMAD.format(annonce.prix_par_jour)} / jour
                                        </strong>
                                    </article>
                                ))}
                            </div>

                            {pagination.last_page > 1 && (
                                <nav className="hero-pagination" aria-label="Pages des résultats">
                                    <button
                                        type="button"
                                        disabled={pagination.current_page <= 1}
                                        onClick={() => lancerRecherche({
                                            ...recherche,
                                            page: pagination.current_page - 1,
                                        })}
                                    >
                                        Précédent
                                    </button>
                                    <span>Page {pagination.current_page} / {pagination.last_page}</span>
                                    <button
                                        type="button"
                                        disabled={pagination.current_page >= pagination.last_page}
                                        onClick={() => lancerRecherche({
                                            ...recherche,
                                            page: pagination.current_page + 1,
                                        })}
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