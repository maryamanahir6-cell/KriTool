
import { useState } from 'react';
import './Connexion.css';

function Connexion({ onInscription , onMotDePasseOublie }) {
    const [affichePassword, setAffichePassword] = useState(false);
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

                <form className="connexion-form">

                    <div className="form-group">
                        <label htmlFor="email">Adresse e-mail</label>
                        <input
                            type="email"
                            id="email"
                            name="email"
                            required
                            placeholder="vous@exemple.ma"
                        />
                    </div>

                    
                    <div className="form-group">
                        <label htmlFor="password">Mot de passe</label>

                        <div className="password-input">
                            <input
                                type={affichePassword ? "text" : "password"}
                                id="password"
                                name="password"
                                required
                                placeholder="8 caractères minimum"
                            />

                            <button
                                type="button"
                                className="toggle-password"
                                onClick={() => setAffichePassword(!affichePassword)}
                                aria-label={affichePassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                            >
                                {affichePassword ? "◉" : "◎"}
                            </button>
                        </div>
                    </div>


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

                    <button type="submit" className="connexion-button">
                        <span>Connexion</span>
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
