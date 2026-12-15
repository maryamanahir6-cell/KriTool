import { useEffect, useRef, useState } from 'react';
import './VerificationEmail.css';

export type HorlogeServeur = { expires_at?: string; server_time?: string; expires_in?: number; max_attempts?: number };
type HorlogeLocale = { echeance: number; max?: number };

export function horlogeLocale(serveur?: HorlogeServeur): HorlogeLocale | undefined {
  const ecart = serveur?.expires_at && serveur.server_time
    ? Date.parse(serveur.expires_at) - Date.parse(serveur.server_time)
    : Number(serveur?.expires_in) * 1000;
  if (!Number.isFinite(ecart)) return;
  return { echeance: Date.now() + Math.max(0, ecart), max: serveur?.max_attempts };
}

export default function CodeEmailCard({ initiale, envoyer, verifier, annuler, occupe, intro, cleHorloge }: {
  initiale?: HorlogeLocale;
  envoyer: () => Promise<HorlogeServeur | undefined>;
  verifier: (code: string) => Promise<unknown>;
  annuler?: () => void;
  occupe?: (valeur: boolean) => void;
  cleHorloge?: string;
  intro?: string;
}) {
  const [horloge, setHorloge] = useState<HorlogeLocale | undefined>(() => {
    if (!cleHorloge) return initiale;
    try {
      const memorisee = JSON.parse(sessionStorage.getItem(cleHorloge) ?? 'null');
      return memorisee?.echeance >= (initiale?.echeance ?? 0) ? memorisee : initiale;
    } catch {
      return initiale;
    }
  });
  const [maintenant, setMaintenant] = useState(Date.now);
  const [chiffres, setChiffres] = useState<string[]>(Array(6).fill(''));
  const [essais, setEssais] = useState<number>();
  const [maximum, setMaximum] = useState(horloge?.max);
  const [bloque, setBloque] = useState(false);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const saisies = useRef<Array<HTMLInputElement | null>>([]);
  const verrou = useRef(false);
  const reste = horloge ? Math.max(0, Math.ceil((horloge.echeance - maintenant) / 1000)) : 0;
  const code = chiffres.join('');

  useEffect(() => {
    if (!horloge) return;
    const actualiser = () => setMaintenant(Date.now());
    const timer = window.setInterval(actualiser, 250);
    document.addEventListener('visibilitychange', actualiser);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', actualiser);
    };
  }, [horloge]);

  function saisir(position: number, texte: string) {
    const valeurs = texte.replace(/\D/g, '');
    const depart = valeurs.length >= 6 ? 0 : position;
    const copie = valeurs.length >= 6 ? Array(6).fill('') : [...chiffres];
    if (!valeurs) copie[position] = '';
    else Array.from(valeurs.slice(0, 6 - depart)).forEach((valeur, index) => {
      copie[depart + index] = valeur;
    });
    setChiffres(copie);
    setErreur('');
    if (valeurs) saisies.current[Math.min(depart + valeurs.length, 5)]?.focus();
  }

  async function executer(renvoi: boolean) {
    if (verrou.current) return;
    verrou.current = true;
    setEnCours(true);
    occupe?.(true);
    setErreur('');
    try {
      if (renvoi) {
        const resultat = horlogeLocale(await envoyer());
        if (!resultat) throw new Error('L’heure d’expiration du code est indisponible. Réessayez.');
        setMaintenant(Date.now());
        setHorloge(resultat);
        if (cleHorloge) sessionStorage.setItem(cleHorloge, JSON.stringify(resultat));
        setMaximum(resultat.max);
        setEssais(0);
        setBloque(false);
        setChiffres(Array(6).fill(''));
      } else if (horloge && Date.now() < horloge.echeance && code.length === 6) {
        await verifier(code);
        if (cleHorloge) sessionStorage.removeItem(cleHorloge);
      }
    } catch (cause) {
      const probleme = cause as { code?: string; attempts?: number; max_attempts?: number } | null;
      if (typeof probleme?.attempts === 'number') setEssais(probleme.attempts);
      if (typeof probleme?.max_attempts === 'number') setMaximum(probleme.max_attempts);
      if (probleme?.code === 'CODE_EXPIRE' || probleme?.code === 'CODE_TENTATIVES_MAX') setBloque(true);
      if (probleme?.code === 'CODE_INCORRECT') setChiffres(Array(6).fill(''));
      setErreur(cause instanceof Error ? cause.message : 'Impossible de vérifier le code.');
    } finally {
      setEnCours(false);
      occupe?.(false);
      verrou.current = false;
    }
  }

  return <form className="verification-container" aria-busy={enCours} onSubmit={event => {
    event.preventDefault();
    void executer(!horloge);
  }}>
    <p className="verification-intro">{intro ?? (horloge
      ? 'Saisissez le code reçu par e-mail.'
      : 'Recevez un code de vérification par e-mail.')}</p>
    {horloge && <>
      <div className="code-inputs" role="group" aria-label="Code de vérification à six chiffres">
        {chiffres.map((chiffre, index) => <input key={index}
          ref={element => { saisies.current[index] = element; }}
          aria-label={'Chiffre ' + (index + 1)} inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'} value={chiffre}
          disabled={enCours || bloque || !reste}
          onFocus={event => event.currentTarget.select()}
          onChange={event => saisir(index, event.target.value)}
          onPaste={event => {
            event.preventDefault();
            saisir(index, event.clipboardData.getData('text'));
          }}
          onKeyDown={event => {
            const precedent = event.key === 'ArrowLeft' || (event.key === 'Backspace' && !chiffre);
            if (precedent || event.key === 'ArrowRight') {
              event.preventDefault();
              saisies.current[index + (precedent ? -1 : 1)]?.focus();
            }
          }} />)}
      </div>
      <div className="verification-timer">
        {reste ? <>Le code expire dans <strong>{String(Math.floor(reste / 60)).padStart(2, '0')}:{String(reste % 60).padStart(2, '0')}</strong></> : 'Le code a expiré.'}
      </div>
      {essais !== undefined && maximum !== undefined
        && <div className="verification-attempts">Tentatives utilisées : {essais}/{maximum}</div>}
    </>}
    {erreur && <p className="verification-message" role="alert">{erreur}</p>}
    <button className="verification-button" type="submit"
      disabled={enCours || Boolean(horloge && (bloque || !reste || code.length !== 6))}>
      {enCours ? 'En cours…' : horloge ? 'Vérifier' : 'Envoyer un code'}
    </button>
    {horloge && <button className="resend-button" type="button" disabled={enCours}
      onClick={() => void executer(true)}>Renvoyer le code</button>}
    {annuler && <button className="resend-button" type="button" disabled={enCours} onClick={annuler}>Annuler</button>}
  </form>;
}
