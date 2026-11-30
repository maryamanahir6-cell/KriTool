
import { useEffect, useRef, useState } from 'react';
import './VerificationEmail.css';

const CODE_TEST = '123456';

function VerificationEmail({ email, onConnexion }) {
    const [code, setCode] = useState(['', '', '', '', '', '']);
    const [tentatives, setTentatives] = useState(0);
    const [tempsRestant, setTempsRestant] = useState(60);
    const [message, setMessage] = useState('');
    const [verifie, setVerifie] = useState(false);

    const inputsRef = useRef([]);

    const codeExpire = tempsRestant === 0;
    const limiteAtteinte = tentatives >= 3;
    const peutRenvoyer = codeExpire || limiteAtteinte;

    // Compte à rebours de 60 secondes
    useEffect(() => {
        if (tempsRestant <= 0 || verifie) return;

        const timer = setInterval(() => {
            setTempsRestant((temps) => Math.max(0, temps - 1));
        }, 1000);

        return () => clearInterval(timer);
    }, [tempsRestant, verifie]);

    // Saisie automatique dans les 6 cases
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

    // Retour à la case précédente avec la touche Retour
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

    // Vérification du code
    const handleVerification = (e) => {
        e.preventDefault();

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

        if (codeSaisi === CODE_TEST) {
            setVerifie(true);
            setMessage('');
        } else {
            const nouvellesTentatives = tentatives + 1;
            setTentatives(nouvellesTentatives);
            setMessage(
                nouvellesTentatives >= 3
                    ? 'Trois tentatives utilisées. Demandez un nouveau code.'
                    : `Code incorrect. Il vous reste ${3 - nouvellesTentatives} tentative(s).`
            );
            setCode(['', '', '', '', '', '']);
            inputsRef.current[0]?.focus();
        }
    };

    // Simulation du renvoi du code
    const handleRenvoyerCode = () => {
        if (!peutRenvoyer) return;

        setCode(['', '', '', '', '', '']);
        setTentatives(0);
        setTempsRestant(60);
        setMessage('Un nouveau code a été envoyé (simulation).');
        inputsRef.current[0]?.focus();
    };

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
                                        disabled={peutRenvoyer}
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
                                        <strong>
                                            {' '}
                                            {`00:${String(tempsRestant).padStart(2, '0')}`}
                                        </strong>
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
                                disabled={peutRenvoyer}
                            >
                                <span>Vérifier mon adresse e-mail</span>
                                <span className="arrow">→</span>
                            </button>
                        </form>

                        <div className="resend-section">
                            <p>Vous n'avez pas reçu le code ?</p>

                            <button
                                type="button"
                                className="resend-button"
                                onClick={handleRenvoyerCode}
                                disabled={!peutRenvoyer}
                            >
                                Renvoyer le code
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
