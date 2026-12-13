
import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import './MotDePasseOublie.css';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

function MotDePasseOublie({ onConnexion }) {
    const { setEmailSending } = useOutletContext();

    const [etape, setEtape] = useState(1);

    const [email, setEmail] = useState('');
    const [code, setCode] = useState(['', '', '', '', '', '']);
    const [nouveauPassword, setNouveauPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');

    const [resetToken, setResetToken] = useState('');
    const [message, setMessage] = useState('');
    const [chargement, setChargement] = useState(false);
    const [tempsRestant, setTempsRestant] = useState(120);
    const [tentatives, setTentatives] = useState(0);

    const inputsRef = useRef([]);

    const API = apiBase + '/mot-de-passe';

    const codeExpire = tempsRestant === 0;
    const limiteAtteinte = tentatives >= 3;
    const peutRenvoyer = codeExpire || limiteAtteinte;

    // Appel POST generique vers Laravel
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

        return {
            ok: reponse.ok,
            resultat
        };
    };

    const premiereErreur = (resultat) =>
        (resultat.errors && Object.values(resultat.errors)[0]?.[0]) ||
        resultat.message ||
        'Une erreur est survenue.';

    // Compte à rebours de 2 minutes
    useEffect(() => {
        if (etape !== 2 || tempsRestant <= 0) return;

        const timer = setInterval(() => {
            setTempsRestant((temps) => Math.max(0, temps - 1));
        }, 1000);

        return () => clearInterval(timer);
    }, [etape, tempsRestant]);

    // Saisie des 6 chiffres
    const handleCodeChange = (index, value) => {
        if (peutRenvoyer || chargement) return;

        const chiffre = value.replace(/\D/g, '').slice(-1);
        const nouveauCode = [...code];

        nouveauCode[index] = chiffre;

        setCode(nouveauCode);
        setMessage('');

        if (chiffre && index < 5) {
            inputsRef.current[index + 1]?.focus();
        }
    };

    // Navigation entre les cases
    const handleKeyDown = (index, e) => {
        if (e.key === 'Backspace' && !code[index] && index > 0) {
            inputsRef.current[index - 1]?.focus();
        }

        if (e.key === 'ArrowLeft' && index > 0) {
            inputsRef.current[index - 1]?.focus();
        }

        if (e.key === 'ArrowRight' && index < 5) {
            inputsRef.current[index + 1]?.focus();
        }
    };

    // Etape 1 : envoyer le code par email
    const handleEnvoyerCode = async (e) => {
        e.preventDefault();

        setMessage('');
        setChargement(true);
        setEmailSending(true);

        try {
            const { ok, resultat } = await appeler('envoyer-code', {
                email
            });

            if (!ok) {
                setMessage(premiereErreur(resultat));
                return;
            }

            setCode(['', '', '', '', '', '']);
            setTentatives(0);
            setTempsRestant(120);
            setEtape(2);

        } catch {
            setMessage('Impossible de contacter le serveur.');
        } finally {
            setChargement(false);
            setEmailSending(false);
        }
    };

    // Etape 2 : verifier le code
    const handleVerifierCode = async (e) => {
        e.preventDefault();

        setMessage('');

        if (codeExpire) {
            setMessage('Le code a expiré. Demandez un nouveau code.');
            return;
        }

        if (limiteAtteinte) {
            setMessage('Vous avez atteint les 3 tentatives autorisées.');
            return;
        }

        const codeSaisi = code.join('');

        if (codeSaisi.length !== 6) {
            setMessage('Veuillez saisir les 6 chiffres du code.');
            return;
        }

        setChargement(true);

        try {
            const { ok, resultat } = await appeler('verifier-code', {
                email,
                code: codeSaisi
            });

            if (!ok) {
                if (
                    resultat.message?.toLowerCase().includes('incorrect')
                ) {
                    const nouvellesTentatives = tentatives + 1;
                    setTentatives(nouvellesTentatives);

                    setMessage(
                        nouvellesTentatives >= 3
                            ? 'Trois tentatives utilisées. Demandez un nouveau code.'
                            : `Code incorrect. Il vous reste ${3 - nouvellesTentatives} tentative(s).`
                    );
                } else if (resultat.message?.includes('Trop de tentatives')) {
                    setTentatives(3);
                    setMessage('Trop de tentatives. Demandez un nouveau code.');
                } else {
                    setMessage(premiereErreur(resultat));
                }

                setCode(['', '', '', '', '', '']);
                inputsRef.current[0]?.focus();

                return;
            }

            setResetToken(resultat.reset_token);
            setMessage('');
            setEtape(3);

        } catch {
            setMessage('Impossible de contacter le serveur.');
        } finally {
            setChargement(false);
        }
    };

    // Renvoyer un nouveau code
    const handleRenvoyerCode = async () => {
        if (!peutRenvoyer || chargement) return;

        setMessage('');
        setChargement(true);
        setEmailSending(true);

        try {
            const { ok, resultat } = await appeler('renvoyer-code', {
                email
            });

            if (!ok) {
                setMessage(premiereErreur(resultat));
                return;
            }

            setCode(['', '', '', '', '', '']);
            setTentatives(0);
            setTempsRestant(120);

            setMessage('Un nouveau code a été envoyé par e-mail.');

            inputsRef.current[0]?.focus();

        } catch {
            setMessage('Impossible de contacter le serveur.');
        } finally {
            setChargement(false);
            setEmailSending(false);
        }
    };

    // Etape 3 : enregistrer le nouveau mot de passe
    const handleChangerPassword = async (e) => {
        e.preventDefault();

        setMessage('');

        if (nouveauPassword.length < 8) {
            setMessage('Le mot de passe doit contenir au moins 8 caractères.');
            return;
        }

        if (nouveauPassword !== confirmation) {
            setMessage('Les deux mots de passe ne correspondent pas.');
            return;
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

    // Formatage du compte à rebours
    const minutes = String(Math.floor(tempsRestant / 60)).padStart(2, '0');
    const secondes = String(tempsRestant % 60).padStart(2, '0');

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
                            'Nous avons envoyé un code de vérification à :'}

                        {etape === 3 &&
                            'Choisissez un nouveau mot de passe pour votre compte.'}
                    </p>

                    {etape === 2 && (
                        <strong className="verification-email">
                            {email}
                        </strong>
                    )}
                </div>

                {message && (
                    <p
                        style={{
                            color: '#c0392b',
                            marginBottom: '12px'
                        }}
                        role="alert"
                    >
                        {message}
                    </p>
                )}

                {/* ETAPE 1 : EMAIL */}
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

                        <button
                            type="submit"
                            className="mot-de-passe-button"
                            disabled={chargement}
                        >
                            <span>Envoyer le code</span>
                            <span className="arrow">→</span>
                        </button>
                    </form>
                )}

                {/* ETAPE 2 : VERIFICATION DU CODE */}
                {etape === 2 && (
                    <>
                        <form onSubmit={handleVerifierCode}>
                            <label className="verification-label">
                                Code de vérification
                            </label>

                            <div className="code-inputs">
                                {code.map((chiffre, index) => (
                                    <input
                                        key={index}
                                        ref={(element) => {
                                            inputsRef.current[index] = element;
                                        }}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength="1"
                                        value={chiffre}
                                        disabled={peutRenvoyer || chargement}
                                        onChange={(e) =>
                                            handleCodeChange(index, e.target.value)
                                        }
                                        onKeyDown={(e) =>
                                            handleKeyDown(index, e)
                                        }
                                        aria-label={`Chiffre ${index + 1}`}
                                    />
                                ))}
                            </div>

                            <div className="verification-timer">
                                {codeExpire ? (
                                    <span>Le code a expiré.</span>
                                ) : (
                                    <span>
                                        Le code expire dans :
                                        <strong> {minutes}:{secondes}</strong>
                                    </span>
                                )}
                            </div>

                            <div className="verification-attempts">
                                Tentatives utilisées : {tentatives}/3
                            </div>

                            <button
                                type="submit"
                                className="mot-de-passe-button"
                                disabled={peutRenvoyer || chargement}
                            >
                                <span>
                                    {chargement
                                        ? 'Vérification en cours...'
                                        : 'Vérifier le code'}
                                </span>
                                <span className="arrow">→</span>
                            </button>
                        </form>

                        <div className="register-link">
                            <p>Vous n'avez pas reçu le code ?</p>

                            <button
                                type="button"
                                onClick={handleRenvoyerCode}
                                disabled={!peutRenvoyer || chargement}
                                className="resend-button"
                            >
                                {chargement
                                    ? 'Envoi en cours...'
                                    : 'Renvoyer le code'}
                            </button>

                            {!peutRenvoyer && (
                                <span className="resend-info">
                                    Disponible après expiration ou 3 erreurs.
                                </span>
                            )}
                        </div>
                    </>
                )}

                {/* ETAPE 3 : NOUVEAU MOT DE PASSE */}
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
                                placeholder="Confirmez votre mot de passe"
                                value={confirmation}
                                onChange={(e) => setConfirmation(e.target.value)}
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className="mot-de-passe-button"
                            disabled={chargement}
                        >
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
