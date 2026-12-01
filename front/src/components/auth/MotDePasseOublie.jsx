import { useState } from 'react';
import './MotDePasseOublie.css';

function MotDePasseOublie({ onConnexion }) {
    const [etape, setEtape] = useState(1);

    const [email, setEmail] = useState('');
    const [code, setCode] = useState('');
    const [nouveauPassword, setNouveauPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');

    const [resetToken, setResetToken] = useState('');
    const [message, setMessage] = useState('');
    const [chargement, setChargement] = useState(false);

    const API = 'http://127.0.0.1:8000/api/mot-de-passe';

    // Appel POST generique vers le backend Laravel
    const appeler = async (chemin, corps) => {
        const reponse = await fetch(`${API}/${chemin}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(corps)
        });
        const resultat = await reponse.json().catch(() => ({}));
        return { ok: reponse.ok, resultat };
    };

    const premiereErreur = (resultat) =>
        (resultat.errors && Object.values(resultat.errors)[0]?.[0]) ||
        resultat.message ||
        'Une erreur est survenue.';

    // Etape 1 : envoyer le code par email
    const handleEnvoyerCode = async (e) => {
        e.preventDefault();
        setMessage('');
        setChargement(true);
        try {
            const { ok, resultat } = await appeler('envoyer-code', { email });
            if (!ok) return setMessage(premiereErreur(resultat));
            setEtape(2);
        } catch {
            setMessage('Impossible de contacter le serveur.');
        } finally {
            setChargement(false);
        }
    };

    // Etape 2 : verifier le code
    const handleVerifierCode = async (e) => {
        e.preventDefault();
        setMessage('');
        setChargement(true);
        try {
            const { ok, resultat } = await appeler('verifier-code', { email, code });
            if (!ok) {
                setCode('');
                if (resultat.message?.includes('Trop de tentatives')) setEtape(1);
                return setMessage(premiereErreur(resultat));
            }
            setResetToken(resultat.reset_token);
            setEtape(3);
        } catch {
            setMessage('Impossible de contacter le serveur.');
        } finally {
            setChargement(false);
        }
    };

    // Etape 3 : enregistrer le nouveau mot de passe
    const handleChangerPassword = async (e) => {
        e.preventDefault();
        setMessage('');

        if (nouveauPassword.length < 8) {
            return setMessage('Le mot de passe doit contenir au moins 8 caractères.');
        }
        if (nouveauPassword !== confirmation) {
            return setMessage('Les deux mots de passe ne correspondent pas.');
        }

        setChargement(true);
        try {
            const { ok, resultat } = await appeler('reinitialiser', {
                email,
                reset_token: resetToken,
                mot_de_passe: nouveauPassword,
                mot_de_passe_confirmation: confirmation
            });
            if (!ok) return setMessage(premiereErreur(resultat));
            alert(resultat.message || 'Mot de passe modifié.');
            onConnexion();
        } catch {
            setMessage('Impossible de contacter le serveur.');
        } finally {
            setChargement(false);
        }
    };
        // Renvoyer un nouveau code (étape 2)
    const handleRenvoyerCode = async () => {
        setMessage('');
        setChargement(true);
        try {
            const { ok, resultat } = await appeler('renvoyer-code', { email });
            if (!ok) return setMessage(premiereErreur(resultat));
            setCode('');
            setMessage('Un nouveau code a été envoyé par email.');
        } catch {
            setMessage('Impossible de contacter le serveur.');
        } finally {
            setChargement(false);
        }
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

                {message && (
                    <p style={{ color: '#c0392b', marginBottom: '12px' }}>{message}</p>
                )}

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

                        <button type="submit" className="mot-de-passe-button" disabled={chargement}>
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
                                placeholder="Code à 6 chiffres"
                                maxLength={6}
                                inputMode="numeric"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                required
                            />
                        </div>

                        <button type="submit" className="mot-de-passe-button" disabled={chargement}>
                            <span>Vérifier le code</span>
                            <span className="arrow">→</span>
                        </button>
                    </form>
                )}
            <div className="register-link">
                            Vous n'avez pas reçu le code ?
                            <a
                                href="#"
                                onClick={(e) => {
                                    e.preventDefault();
                                    if (!chargement) handleRenvoyerCode();
                                }}
                            >
                                Renvoyer le code
                            </a>
                        </div>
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

                        <button type="submit" className="mot-de-passe-button" disabled={chargement}>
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