import { horlogeLocale } from "./CodeEmailCard";

import { useState } from 'react';
import './Inscription.css';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

function Inscription({ onConnexion , onVerification }) {
    const [role, setRole] = useState('client');
    const [affichePassword, setAffichePassword] = useState(false);
    const [afficheConfirmation, setAfficheConfirmation] = useState(false);
    const [erreur, setErreur] = useState('');
    const [chargement, setChargement] = useState(false);

    const [formData, setFormData] = useState({
        prenom: '',
        nom: '',
        surnom: '',
        email: '',
        telephone: '',
        adresse: '',
        ville: '',
        password: '',
        confirmation: ''
    });

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData({
            ...formData,
            [name]: value
        });
    };

    
const handleSubmit = async (e) => {
    e.preventDefault();

    setErreur('');

    if (formData.password !== formData.confirmation) {
        setErreur('Les deux mots de passe ne correspondent pas.');
        return;
    }

    if (formData.password.length < 8) {
        setErreur('Le mot de passe doit contenir au moins 8 caractères.');
        return;
    }

    setChargement(true);

    const donnees = {
        nom: formData.nom,
        prenom: formData.prenom,
        surnom: formData.surnom,
        email: formData.email,
        telephone: formData.telephone,
        adresse: formData.adresse,
        ville: formData.ville,
        role: role,
        mot_de_passe: formData.password,
        mot_de_passe_confirmation: formData.confirmation
    };

    try {
        const reponse = await fetch(apiBase + '/inscription', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(donnees)
        });

        const resultat = await reponse.json();

        if (!reponse.ok) {
            if (resultat.errors) {
                const premiereErreur = Object.values(resultat.errors)[0][0];
                setErreur(premiereErreur);
            } else {
                setErreur(resultat.message || "Une erreur est survenue.");
            }
            return;
        }

        // Inscription réussie : afficher la page de vérification
        onVerification({
            email: resultat.email,
            horloge: horlogeLocale(resultat),
        });

    } catch (error) {
        setErreur("Impossible de contacter le serveur Laravel.");
    } finally {
        setChargement(false);
    }
};


    return (
        <div className="inscription-page">
            <div className="inscription-container">

                <div className="inscription-intro">
                    <div className="intro-label">
                        <span></span>
                        REJOINDRE KRITOOL
                    </div>

                    <h1>Créez votre compte</h1>
                    <p>Inscrivez-vous pour découvrir nos services.</p>
                </div>

                <form className="inscription-form" onSubmit={handleSubmit}>

                    {/* Choix du type de compte */}
                    <div className="role-group">
                        <label>Type de compte</label>

                        <div className="role-options">
                            <button
                                type="button"
                                className={role === 'client' ? 'role-button active' : 'role-button'}
                                onClick={() => setRole('client')}
                            >
                                Client
                            </button>

                            <button
                                type="button"
                                className={role === 'partenaire' ? 'role-button active' : 'role-button'}
                                onClick={() => setRole('partenaire')}
                            >
                                Partenaire
                            </button>
                        </div>
                    </div>

                    {/* Prénom et nom */}
                    <div className="form-row">
                        <div className="form-group">
                            <label htmlFor="prenom">Prénom</label>
                            <input
                                type="text"
                                id="prenom"
                                name="prenom"
                                value={formData.prenom}
                                onChange={handleChange}
                                placeholder="Votre prénom"
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="nom">Nom</label>
                            <input
                                type="text"
                                id="nom"
                                name="nom"
                                value={formData.nom}
                                onChange={handleChange}
                                placeholder="Votre nom"
                                required
                            />
                        </div>
                    </div>

                    {/* Surnom */}
                    <div className="form-group">
                        <label htmlFor="surnom">Surnom</label>
                        <input
                            type="text"
                            id="surnom"
                            name="surnom"
                            value={formData.surnom}
                            onChange={handleChange}
                            placeholder="Choisissez un surnom"
                            required
                        />
                    </div>

                    {/* Email */}
                    <div className="form-group">
                        <label htmlFor="email">Adresse e-mail</label>
                        <input
                            type="email"
                            id="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="vous@exemple.ma"
                            required
                        />
                    </div>

                    {/* Téléphone */}
                    <div className="form-group">
                        <label htmlFor="telephone">Téléphone</label>
                        <input
                            type="tel"
                            id="telephone"
                            name="telephone"
                            value={formData.telephone}
                            onChange={handleChange}
                            placeholder="Votre numéro de téléphone"
                            required
                        />
                    </div>

                    {/* Adresse */}
                    <div className="form-group">
                        <label htmlFor="adresse">Adresse</label>
                        <input
                            type="text"
                            id="adresse"
                            name="adresse"
                            value={formData.adresse}
                            onChange={handleChange}
                            placeholder="Votre adresse"
                            required
                        />
                    </div>

                    {/* Ville */}
                    <div className="form-group">
                        <label htmlFor="ville">Ville</label>
                        <input
                            type="text"
                            id="ville"
                            name="ville"
                            value={formData.ville}
                            onChange={handleChange}
                            placeholder="Votre ville"
                            required
                        />
                    </div>

                    {/* Mot de passe */}
                    <div className="form-group">
                        <label htmlFor="password">Mot de passe</label>

                        <div className="password-input">
                            <input
                                type={affichePassword ? 'text' : 'password'}
                                id="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                placeholder="8 caractères minimum"
                                required
                            />

                            <button
                                type="button"
                                className="toggle-password"
                                onClick={() => setAffichePassword(!affichePassword)}
                            >
                                {affichePassword ? '◉' : '◎'}
                            </button>
                        </div>
                    </div>

                    {/* Confirmation */}
                    <div className="form-group">
                        <label htmlFor="confirmation">
                            Confirmer le mot de passe
                        </label>

                        <div className="password-input">
                            <input
                                type={afficheConfirmation ? 'text' : 'password'}
                                id="confirmation"
                                name="confirmation"
                                value={formData.confirmation}
                                onChange={handleChange}
                                placeholder="Confirmez votre mot de passe"
                                required
                            />

                            <button
                                type="button"
                                className="toggle-password"
                                onClick={() => setAfficheConfirmation(!afficheConfirmation)}
                            >
                                {afficheConfirmation ? '◉' : '◎'}
                            </button>
                        </div>
                    </div>

                    {/* Conditions */}
                    <div className="terms-group">
                        <label>
                            <input type="checkbox" required />
                            <span>J'accepte les conditions d'utilisation</span>
                        </label>
                    </div>
                    {erreur && (
                    <p className="form-error">
                            {erreur}
                        </p>
                    )}

                    {/* Bouton */}
                    <button
                        type="submit"
                        className="inscription-button"
                        disabled={chargement}>
                        <span>{chargement ? 'Inscription en cours...' : "S'inscrire"}</span>
                        <span className="arrow">→</span>
                        </button>

                    <div className="register-link">
                        Déjà membre ?
                        <a href="#" onClick={(e) => {
                                e.preventDefault();
                                onConnexion();
                            }}>
                                Connexion
                            </a>
                    </div>

                </form>

                <div className="inscription-footer">
                    Vos informations personnelles restent confidentielles.
                </div>

            </div>
        </div>
    );
}

export default Inscription;
