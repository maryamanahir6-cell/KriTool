import { useState } from "react";
import "./Connexion.css";

const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");


function Connexion({ onInscription, onMotDePasseOublie, onLogin }) {
    const [affichePassword, setAffichePassword] = useState(false);
    const [email, setEmail] = useState('');
    const [motDePasse, setMotDePasse] = useState('');
    const [erreur, setErreur] = useState('');
    const [chargement, setChargement] = useState(false);
    const handleSubmit = async (e) => {
        e.preventDefault();
        const remember = new FormData(e.currentTarget).get("remember") === "on";
        setErreur('');
        setChargement(true);

        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 20000);

        try {
            const reponse = await fetch(`${apiBase}/connexion`, {
                signal: controller.signal,
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    email,
                    mot_de_passe: motDePasse,
                }),
            });

            if (!reponse.ok) {
                const messages = {
                    401: 'Adresse e-mail ou mot de passe incorrect.',
                    403: 'La connexion à ce compte est indisponible.',
                    422: 'Vérifiez votre adresse e-mail et les informations saisies.',
                    429: 'Trop de tentatives. Patientez avant de réessayer.',
                };

                setErreur(
                    messages[reponse.status] ??
                    'Connexion momentanément indisponible. Réessayez dans quelques instants.'
                );
                return;
            }

            let resultat;
            try {
                resultat = await reponse.json();
            } catch {
                throw new Error('Le serveur de connexion a renvoyé une réponse invalide.');
            }

            if (!resultat || typeof resultat !== 'object' ||
                typeof resultat.token !== 'string' || !resultat.token) {
                throw new Error('Le serveur n’a pas renvoyé de jeton de connexion.');
            }

            await onLogin(resultat.token, remember);
        } catch (error) {
            if (error instanceof Error && error.name === 'AbortError') {
                setErreur('Le serveur met trop de temps à répondre. Réessaie dans un instant.');
            } else if (error instanceof TypeError) {
                setErreur('Impossible de contacter le serveur Laravel.');
            } else if (error instanceof Error) {
                setErreur(error.message);
            } else {
                setErreur('Connexion momentanément indisponible. Réessayez dans quelques instants.');
            }
        } finally {
            window.clearTimeout(timeout);
            setChargement(false);
        }
    };

    return (
        <div className="connexion-page">

            <div className="connexion-container">

                <div className="connexion-intro">
                    <div className="intro-label">
                        <span></span>
                        HEUREUX DE VOUS REVOIR
                    </div>

                    <h1>Connexion</h1>

                    <p>Accédez à vos locations et projets.</p>
                </div>

                <form className="connexion-form" onSubmit={handleSubmit}>

                    <div className="form-group">
                        <label htmlFor="email">Adresse e-mail</label>
                        <input
                            type="email"
                            id="email"
                            name="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            placeholder="vous@exemple.ma"
                        />
                    </div>

                    
                    <div className="form-group">
                        <label htmlFor="password">Mot de passe</label>

                        <div className="password-input">
                            <input
                                type={affichePassword ? 'text' : 'password'}
                                id="password"
                                name="mot_de_passe"
                                value={motDePasse}
                                onChange={(e) => setMotDePasse(e.target.value)}
                                required
                                placeholder="Votre mot de passe"
                            />

                            <button
                                type="button"
                                className="toggle-password"
                                onClick={() => setAffichePassword(!affichePassword)}
                                aria-label={affichePassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                            >
                                {affichePassword ? '◉' : '◎'}
                            </button>
                        </div>
                    </div>

                    {erreur && (
                        <p className="connexion-error" role="alert">
                            {erreur}
                        </p>
                    )}

                    <div className="connexion-options">
                        <label className="remember-me">
                            <input type="checkbox" name="remember" />
                            <span>Se souvenir de moi</span>
                        </label>

                        <a href="#" onClick={(e) => {
                                e.preventDefault();
                                onMotDePasseOublie();
                            }}>
                            Mot de passe oublié ?
                        </a>
                    </div>

                    <button
                        type="submit"
                        className="connexion-button"
                        disabled={chargement}
                    >
                        <span>{chargement ? 'Connexion en cours...' : 'Connexion'}</span>
                        <span className="arrow">→</span>
                    </button>

                    <div className="register-link">
                        Pas encore de compte ?
                        <a href="#" onClick={(e) => {
                                e.preventDefault();
                                onInscription();
                            }}>
                                Créer un compte
                        </a>
                    </div>

                </form>

                <div className="connexion-footer">
                    En continuant, vous acceptez les conditions
                    d'utilisation et la politique de confidentialité.
                </div>

            </div>

        </div>
    );
}

export default Connexion;
