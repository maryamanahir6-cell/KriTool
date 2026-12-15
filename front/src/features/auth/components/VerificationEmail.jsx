import { useState } from 'react';
import CodeEmailCard from './CodeEmailCard';
import { saveSessionToken } from '../sessionToken';
import { clearOnce } from '../../../shared/api/once';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export default function VerificationEmail({ email, horloge, onConnexion, onVerified }) {
  const [verifie, setVerifie] = useState(false);

  async function appeler(action, corps) {
    const reponse = await fetch(apiBase + '/2fa/' + action, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, ...corps }),
    });
    const data = await reponse.json();
    if (!reponse.ok) throw Object.assign(new Error(data.message || 'Vérification indisponible.'), data);
    return data;
  }

  async function verifier(code) {
    const data = await appeler('verifier', { code });
    if (!data.token) throw new Error('La vérification ne contient pas de jeton.');
    if (onVerified) {
      await onVerified(data.token);
      return;
    }
    clearOnce();
    saveSessionToken(data.token);
    setVerifie(true);
  }

  return <div className="verification-page">
    <h1>Vérification de votre adresse e-mail</h1>
    {verifie ? <div className="verification-container">
      <p role="status">Votre adresse e-mail est vérifiée.</p>
      <button className="verification-button" type="button" onClick={onConnexion}>Continuer</button>
    </div> : <CodeEmailCard initiale={horloge} cleHorloge={"kritool.inscription.2fa:" + email} envoyer={() => appeler('renvoyer')} verifier={verifier} />}
  </div>;
}
