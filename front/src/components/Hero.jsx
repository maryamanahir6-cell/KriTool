
import { useState } from 'react';
import './Hero.css';

export default function Hero() {
    const [outil, setOutil] = useState('');
    const [ville, setVille] = useState('');
    const [categorie, setCategorie] = useState('');

    const handleSearch = (e) => {
        e.preventDefault();

        console.log({
            outil,
            ville,
            categorie
        });
    };

    return (
        <section className="hero">
            <div className="hero-container">

                <div className="hero-eyebrow">
                    <span className="eyebrow-line"></span>
                    <span className="eyebrow-icon">✧</span>
                    <span>LOCATION LOCALE, PROJETS SANS LIMITES</span>
                </div>

                <h1 className="hero-title">
                    Louez ce dont vous avez
                    <br />
                    besoin.
                    <br />
                    <span>
                        Créez ce que vous
                        <br />
                        imaginez.
                    </span>
                </h1>

                <p className="hero-description">
                    Trouvez le bon équipement près de chez vous et louez en toute confiance
                    <br className="desktop-break" />
                    auprès de propriétaires vérifiés.
                </p>

                <form className="hero-search" onSubmit={handleSearch}>

                    {/* Recherche par outil */}
                    <div className="search-field search-tool">
                        <svg viewBox="0 0 24 24">
                            <circle cx="11" cy="11" r="7" />
                            <path d="m16 16 4 4" />
                        </svg>

                        <input
                            type="text"
                            placeholder="Rechercher un outil, une marque..."
                            value={outil}
                            onChange={(e) => setOutil(e.target.value)}
                        />
                    </div>

                    {/* Recherche par ville */}
                    <div className="search-field">
                        <svg viewBox="0 0 24 24">
                            <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                            <circle cx="12" cy="10" r="2.5" />
                        </svg>

                        <select
                            value={ville}
                            onChange={(e) => setVille(e.target.value)}
                        >
                            <option value="">Toute ville</option>
                            <option value="Tétouan">Tétouan</option>
                            <option value="Tanger">Tanger</option>
                            <option value="Rabat">Rabat</option>
                            <option value="Casablanca">Casablanca</option>
                            <option value="Fès">Fès</option>
                            <option value="Marrakech">Marrakech</option>
                        </select>
                    </div>

                    {/* Recherche par catégorie */}
                    <div className="search-field">
                        <svg viewBox="0 0 24 24">
                            <rect x="3" y="3" width="18" height="18" rx="2" />
                            <path d="M3 10h18M10 3v18" />
                        </svg>

                        <select
                            value={categorie}
                            onChange={(e) => setCategorie(e.target.value)}
                        >
                            <option value="">Toutes catégories</option>
                            <option value="Bricolage">Bricolage</option>
                            <option value="Jardinage">Jardinage</option>
                            <option value="Construction">Construction</option>
                            <option value="Réparation">Réparation</option>
                        </select>
                    </div>

                    <button type="submit" className="hero-search-button">
                        Rechercher
                        <span>→</span>
                    </button>

                </form>

                <div className="hero-benefits">

                    <div className="hero-benefit">
                        <svg viewBox="0 0 24 24">
                            <path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5l-8-3Z" />
                            <path d="m9 12 2 2 4-4" />
                        </svg>
                        <span>Partenaires vérifiés</span>
                    </div>

                    <div className="hero-benefit">
                        <svg viewBox="0 0 24 24">
                            <circle cx="9" cy="8" r="4" />
                            <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
                            <path d="M17 4a4 4 0 0 1 0 8M22 21v-2a7 7 0 0 0-4-6" />
                        </svg>
                        <span>Paiement direct et transparent</span>
                    </div>

                    <div className="hero-benefit">
                        <svg viewBox="0 0 24 24">
                            <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                            <circle cx="12" cy="10" r="2.5" />
                        </svg>
                        <span>À proximité, partout au Maroc</span>
                    </div>

                </div>
            </div>

            <div className="hero-demo-label">
                DONNÉES DE DÉMONSTRATION
            </div>
        </section>
    );
}
