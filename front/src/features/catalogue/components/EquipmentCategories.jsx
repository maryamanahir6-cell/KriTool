import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import diy from '../../../assets/categorie-bricolage.jpg';
import garden from '../../../assets/categorie-jardinage.png';
import repair from '../../../assets/categorie-construction.png';
import drill from '../../../assets/categorie-perceuses.jpg';
import saw from '../../../assets/categorie-scies.png';
import sander from '../../../assets/categorie-poncage.png';
import level from '../../../assets/categorie-mesure.png';
import painting from '../../../assets/categorie-peinture.jpg';
import hammer from '../../../assets/categorie-construction.png';
import ladder from '../../../assets/categorie-echelles.jpg';
import handTools from '../../../assets/categorie-outillage-main.png';
import wrench from '../../../assets/wrench.webp';
import './EquipmentCategories.css';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

const visuals = [
    { matches: /jardin|tondeuse|taille.haie/, tone: 'garden', image: garden },
    { matches: /reparation|mecani|automobile/, tone: 'repair', image: repair },
    { matches: /perceus|percage|visseus/, tone: 'diy', image: drill },
    { matches: /scies?|decoupe/, tone: 'repair', image: saw },
    { matches: /poncage|ponceus/, tone: 'diy', image: sander },
    { matches: /mesure|metre|niveau/, tone: 'measure', image: level },
    { matches: /peinture|peindre/, tone: 'repair', image: painting },
    { matches: /construction|batiment|chantier|maconnerie/, tone: 'diy', image: hammer },
    { matches: /echelles?|echafaudages?/, tone: 'measure', image: ladder },
    { matches: /outillage a main|outillage/, tone: 'diy', image: handTools },
    { matches: /bricolage/, tone: 'diy', image: diy },
];

function categoryVisual(name) {
    const normalized = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return visuals.find(({ matches }) => matches.test(normalized))
        ?? { tone: 'repair', image: wrench, cutout: true };
}

export default function EquipmentCategories({ standalone = false }) {
    const [categories, setCategories] = useState(null);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const Heading = standalone ? 'h1' : 'h2';

    useEffect(() => {
        const controller = new AbortController();
        async function load() {
            try {
                const response = await fetch(`${apiBase}/recherche/categories`, {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });
                if (!response.ok) throw new Error(`Erreur HTTP ${response.status}.`);
                const data = await response.json();
                if (!Array.isArray(data)) throw new Error('Réponse API invalide.');
                if (!controller.signal.aborted) {
                    setCategories(data.filter((category) =>
                        category && Number.isSafeInteger(Number(category.id)) && Number(category.id) > 0
                        && typeof category.nom === 'string' && category.nom.trim()));
                }
            } catch (cause) {
                if (!controller.signal.aborted) {
                    setError(`Impossible de charger les catégories. ${cause instanceof Error ? cause.message : ''}`);
                }
            }
        }
        void load();
        return () => controller.abort();
    }, [attempt]);

    function retry() {
        setCategories(null);
        setError('');
        setAttempt((value) => value + 1);
    }

    const displayed = standalone ? categories : categories?.slice(0, 3);

    return (
        <section className="equipment-categories" aria-labelledby="equipment-categories-title">
            <div className="equipment-categories__header">
                <Heading id="equipment-categories-title">{standalone ? 'Catégories d’outils' : 'Explorer par catégorie'}</Heading>
                <Link className="equipment-categories__all" to={standalone ? '/explorer' : '/categories'}>
                    {standalone ? 'Toutes les annonces' : 'Toutes les catégories'} <ArrowRight size={17} aria-hidden="true" />
                </Link>
            </div>
            {error && (
                <div className="equipment-categories__notice">
                    <p role="alert">{error}</p>
                    <button type="button" onClick={retry}>Réessayer</button>
                </div>
            )}
            {!error && categories === null && <p className="equipment-categories__notice" role="status">Chargement des catégories…</p>}
            {categories?.length === 0 && <p className="equipment-categories__notice">Aucune catégorie disponible.</p>}
            {displayed?.length > 0 && (
                <ul className="equipment-categories__grid">
                    {displayed.map(({ id, nom }) => {
                        const { tone, image, cutout } = categoryVisual(nom);
                        return (
                            <li key={id}>
                                <Link className={`equipment-category equipment-category--${tone}${cutout ? ' equipment-category--cutout' : ''}`}
                                    to={{ pathname: '/explorer', search: `?categorie_id=${encodeURIComponent(id)}` }}>
                                    <img src={image} alt="" loading="lazy" />
                                    <span className="equipment-category__name">{nom}</span>
                                    <span className="equipment-category__arrow" aria-hidden="true"><ArrowUpRight size={22} /></span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
