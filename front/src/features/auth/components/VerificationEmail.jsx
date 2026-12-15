import { saveSessionToken } from "../sessionToken";
import { useEffect, useRef, useState } from 'react';
import { clearOnce } from '../../../shared/api/once';
import './VerificationEmail.css';

const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");

/** @param {{ email: string, onConnexion: () => void, onVerified?: (token: string) => Promise<void> }} props */
function VerificationEmail({ email, onConnexion, onVerified }) {
    const [code, setCode] = useState(['', '', '', '', '', '']);
    const [tentatives, setTentatives] = useState(0);
    const [tempsRestant, setTempsRestant] = useState(120);
    const [message, setMessage] = useState('');
    const [verifie, setVerifie] = useState(false);
    const [chargement, setChargement] = useState(false);
    const [renvoiEnCours, setRenvoiEnCours] = useState(false);

    const inputsRef = useRef([]);

    const codeExpire = tempsRestant === 0;
    const limiteAtteinte = tentatives >= 3;
    const peutRenvoyer = codeExpire || limiteAtteinte;

    // Compte à rebours de 5 minutes
    useEffect(() => {
        if (tempsRestant <= 0 || verifie) return;

        const timer = setInterval(() => {
            setTempsRestant((temps) => Math.max(0, temps - 1));
        }, 1000);

        return () => clearInterval(timer);
    }, [tempsRestant, verifie]);

    // Saisie des 6 chiffres
    const handleCodeChange = (index, value) => {
        if (peutRenvoyer || verifie) return;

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

    // Vérification réelle auprès de Laravel
    const handleVerification = async (e) => {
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
            const reponse = await fetch(
                `${apiBase}/2fa/verifier`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({
                        email: email,
                        code: codeSaisi
                    })
                }
            );

            const resultat = await reponse.json();

            if (!reponse.ok) {
                if (
                    reponse.status === 422 &&
                    resultat.message?.toLowerCase().includes('incorrect')
                ) {
                    const nouvellesTentatives = tentatives + 1;
                    setTentatives(nouvellesTentatives);

                    setMessage(
                        nouvellesTentatives >= 3
                            ? 'Trois tentatives utilisées. Demandez un nouveau code.'
                            : `Code incorrect. Il vous reste ${3 - nouvellesTentatives} tentative(s).`
                    );
                } else if (reponse.status === 429) {
                    setTentatives(3);
                    setMessage('Trop de tentatives. Demandez un nouveau code.');
                } else {
                    setMessage(resultat.message || 'Code invalide ou expiré.');
                }

                setCode(['', '', '', '', '', '']);
                inputsRef.current[0]?.focus();
                return;
            }

            // Conserver le token pour les prochaines requêtes privées
            const token = resultat.token;

            if (typeof token !== "string" || !token.trim()) {
                throw new Error("Laravel n’a pas renvoyé de jeton de connexion.");
            }

            if (onVerified) {
                await onVerified(token);
                return;
            }

            clearOnce();
            saveSessionToken(token);
            setVerifie(true);
            setMessage("");

        } catch (error) {
            setMessage(
                error instanceof Error
                    ? error.message
                    : "Impossible de terminer la connexion."
            );
        } finally {
            setChargement(false);
        }
    };

    // Demander un nouveau code à Laravel
    const handleRenvoyerCode = async () => {
        if (!peutRenvoyer || renvoiEnCours) return;

        setRenvoiEnCours(true);
        setMessage('');

        try {
            const reponse = await fetch(
                `${apiBase}/2fa/renvoyer`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({ email: email })
                }
            );

            const resultat = await reponse.json();

            if (!reponse.ok) {
                setMessage(resultat.message || 'Impossible de renvoyer le code.');
                return;
            }

            setCode(['', '', '', '', '', '']);
            setTentatives(0);
            setTempsRestant(120);
            setMessage('Un nouveau code a été envoyé par e-mail.');

            inputsRef.current[0]?.focus();

        } catch (error) {
            setMessage('Impossible de contacter le serveur Laravel.');
        } finally {
            setRenvoiEnCours(false);
        }
    };

    // Formatage du compte à rebours en minutes et secondes
    const minutes = String(Math.floor(tempsRestant / 60)).padStart(2, '0');
    const secondes = String(tempsRestant % 60).padStart(2, '0');

    return (
        <div className="verification-page">
            <div className="verification-container">

                <div className="intro-label">
                    <span></span>
                    VÉRIFICATION DE VOTRE COMPTE
                </div>

                {verifie ? (
                    <>
                        <div className="verification-intro">
                            <h1>Adresse vérifiée !</h1>
                            <p>
                                Votre adresse e-mail a été vérifiée avec succès.
                                Bienvenue chez KriTool !
                            </p>
                        </div>

                        <button
                            type="button"
                            className="verification-button"
                            onClick={onConnexion}
                        >
                            <span>Retour à la connexion</span>
                            <span className="arrow">→</span>
                        </button>
                    </>
                ) : (
                    <>
                        <div className="verification-intro">
                            <h1>Vérifiez votre e-mail</h1>
                            <p>
                                Nous avons envoyé un code de vérification à :
                            </p>
                            <strong className="verification-email">
                                {email}
                            </strong>
                        </div>

                        <form onSubmit={handleVerification}>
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

                            {message && (
                                <p className="verification-message" role="alert">
                                    {message}
                                </p>
                            )}

                            <button
                                type="submit"
                                className="verification-button"
                                disabled={peutRenvoyer || chargement}
                            >
                                <span>
                                    {chargement
                                        ? 'Vérification en cours...'
                                        : 'Vérifier mon adresse e-mail'}
                                </span>
                                <span className="arrow">→</span>
                            </button>
                        </form>

                        <div className="resend-section">
                            <p>Vous n'avez pas reçu le code ?</p>

                            <button
                                type="button"
                                className="resend-button"
                                onClick={handleRenvoyerCode}
                                disabled={!peutRenvoyer || renvoiEnCours}
                            >
                                {renvoiEnCours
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

                <div className="verification-footer">
                    Vos informations personnelles restent confidentielles.
                </div>

            </div>
        </div>
    );
}

export default VerificationEmail;