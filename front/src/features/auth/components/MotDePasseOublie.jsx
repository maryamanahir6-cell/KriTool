import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import CodeEmailCard, { horlogeLocale } from './CodeEmailCard';
import './MotDePasseOublie.css';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const cle = 'kritool.reinitialisation.email';

function reprise() {
    try { return JSON.parse(sessionStorage.getItem(cle)); } catch { return null; }
}

export default function MotDePasseOublie({ onConnexion }) {
    const { setEmailSending } = useOutletContext();
    const [initiale, setInitiale] = useState(reprise);
    const [email, setEmail] = useState(initiale?.email ?? '');
    const [jeton, setJeton] = useState('');
    const [etape, setEtape] = useState(initiale ? 2 : 1);
    const [erreur, setErreur] = useState('');
    const [enCours, setEnCours] = useState(false);

    async function appeler(action, corps) {
        const response = await fetch(apiBase + '/mot-de-passe/' + action, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ email, ...corps }),
        });
        const data = await response.json();
        if (!response.ok) {
            const validation = Object.values(data.errors ?? {}).flat()[0];
            throw Object.assign(new Error(validation || data.message || 'La demande a échoué.'), data);
        }
        return data;
    }

    async function envoyer(action) {
        setEmailSending(true);
        try {
            const resultat = await appeler(action);
            const horloge = horlogeLocale(resultat);
            if (!horloge) throw new Error('L’heure d’expiration du code est indisponible.');
            const sauvegarde = { email, horloge };
            sessionStorage.setItem(cle, JSON.stringify(sauvegarde));
            setInitiale(sauvegarde);
            return resultat;
        } finally {
            setEmailSending(false);
        }
    }

    async function traiter(event, action) {
        event.preventDefault();
        setErreur('');
        setEnCours(true);
        try {
            if (action === 'envoyer-code') {
                await envoyer(action);
                setEtape(2);
            } else {
                const champs = Object.fromEntries(new FormData(event.currentTarget));
                await appeler(action, { ...champs, reset_token: jeton });
                sessionStorage.removeItem(cle);
                setEtape(4);
            }
        } catch (cause) {
            setErreur(cause instanceof Error ? cause.message : 'Impossible de contacter le serveur.');
        } finally {
            setEnCours(false);
        }
    }

    return <div className="verification-container">
        <h1>Réinitialiser le mot de passe</h1>
        {erreur && <p className="verification-message" role="alert">{erreur}</p>}
        {etape === 1 && <form onSubmit={event => void traiter(event, 'envoyer-code')}>
            <label>Adresse e-mail<input required type="email" value={email} onChange={event => setEmail(event.target.value)} /></label>
            <button className="verification-button" disabled={enCours}>Envoyer un code</button>
        </form>}
        {etape === 2 && <CodeEmailCard initiale={initiale?.horloge} envoyer={() => envoyer('renvoyer-code')}
            annuler={() => { sessionStorage.removeItem(cle); setEtape(1); }}
            verifier={async code => {
                const data = await appeler('verifier-code', { code });
                setJeton(data.reset_token);
                setEtape(3);
            }} />}
        {etape === 3 && <form onSubmit={event => void traiter(event, 'reinitialiser')}>
            <label>Nouveau mot de passe<input type="password" name="mot_de_passe" autoComplete="new-password" minLength={8} required /></label>
            <label>Confirmer le mot de passe<input type="password" name="mot_de_passe_confirmation" autoComplete="new-password" minLength={8} required /></label>
            <button className="verification-button" disabled={enCours}>Enregistrer le mot de passe</button>
        </form>}
        {etape === 4 && <p role="status">Le mot de passe a été réinitialisé.</p>}
        <button className="resend-button" type="button" onClick={onConnexion}>Retour à la connexion</button>
    </div>;
}
