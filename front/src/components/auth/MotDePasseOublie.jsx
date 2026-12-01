
import { useState } from 'react';
import './MotDePasseOublie.css';

function MotDePasseOublie({ onConnexion }) {
    const [etape, setEtape] = useState(1);

    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [nouveauPassword, setNouveauPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');

    const handleEnvoyerCode = (e) => {
        e.preventDefault();

        // Simulation de l'envoi du code
        setEtape(2);
    };

    const handleVerifierCode = (e) => {
        e.preventDefault();

        // Simulation de la vérification du code
        setEtape(3);
    };

    const handleChangerPassword = (e) => {
        e.preventDefault();

        if (nouveauPassword.length < 8) {
            alert('Le mot de passe doit contenir au moins 8 caractères.');
            return;
        }

        if (nouveauPassword !== confirmation) {
            alert('Les deux mots de passe ne correspondent pas.');
            return;
        }

        alert('Votre mot de passe a été modifié !');
        onConnexion();
    };

    return (
        <div className="mot-de-passe-page">
            <div className="mot-de-passe-container">

                <div className="mot-de-passe-intro">
                    <div className="intro-label">
                        <span></span>
                        RÉCUPÉRATION DU COMPTE
                    </div>

                    <h1>Mot de passe oublié ?</h1>

                    <p>
                        {etape === 1 &&
                            'Entrez votre adresse e-mail pour recevoir un code de vérification.'}

                        {etape === 2 &&
                            'Saisissez le code de vérification envoyé à votre adresse e-mail.'}

                        {etape === 3 &&
                            'Choisissez un nouveau mot de passe pour votre compte.'}
                    </p>
                </div>

                {etape === 1 && (
                    <form onSubmit={handleEnvoyerCode}>
                        <div className="form-group">
                            <label>Adresse e-mail</label>
                            <input
                                type="email"
                                placeholder="exemple@email.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                        </div>

                        <button type="submit" className="mot-de-passe-button">
                            <span>Envoyer le code</span>
                            <span className="arrow">→</span>
                        </button>
                    </form>
                )}

                {etape === 2 && (
                    <form onSubmit={handleVerifierCode}>
                        <div className="form-group">
                            <label>Code de vérification</label>
                            <input
                                type="text"
                                placeholder="Entrez le code reçu"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                required
                            />
                        </div>

                        <button type="submit" className="mot-de-passe-button">
                            <span>Vérifier le code</span>
                            <span className="arrow">→</span>
                        </button>
                    </form>
                )}

                {etape === 3 && (
                    <form onSubmit={handleChangerPassword}>
                        <div className="form-group">
                            <label>Nouveau mot de passe</label>
                            <input
                                type="password"
                                placeholder="Entrez votre nouveau mot de passe"
                                value={nouveauPassword}
                                onChange={(e) => setNouveauPassword(e.target.value)}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Confirmer le mot de passe</label>
                            <input
                                type="password"
                                placeholder="Confirmez votre nouveau mot de passe"
                                value={confirmation}
                                onChange={(e) => setConfirmation(e.target.value)}
                                required
                            />
                        </div>

                        <button type="submit" className="mot-de-passe-button">
                            <span>Modifier le mot de passe</span>
                            <span className="arrow">→</span>
                        </button>
                    </form>
                )}

                <div className="register-link">
                    Vous vous souvenez de votre mot de passe ?
                    <a
                        href="#"
                        onClick={(e) => {
                            e.preventDefault();
                            onConnexion();
                        }}
                    >
                        Connexion
                    </a>
                </div>

                <div className="inscription-footer">
                    Vos informations personnelles restent confidentielles.
                </div>

            </div>
        </div>
    );
}

export default MotDePasseOublie;
