import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { demanderCode, type ActionVerifiee, type StatutDemande } from './demandesPartenaire.api';
import '../../components/auth/VerificationEmail.css';
import './InterfaceDemandes.css';

export const statutLibelles: Record<StatutDemande, string> = {
  en_attente: 'En attente',
  confirmee: 'Confirmée',
  refusee: 'Refusée',
  annulee: 'Annulée',
  en_cours: 'En cours',
  terminee: 'Terminée',
  expiree: 'Expirée',
};

const tons = { en_attente: 'pending', confirmee: 'positive', refusee: 'negative', en_cours: 'active', terminee: 'positive', annulee: 'negative', expiree: 'negative' };

export const erreurDemande = (cause: unknown) =>
  cause instanceof Error ? cause.message : 'Une erreur est survenue. Réessayez.';

const calendrier = new Intl.DateTimeFormat('fr-MA', { dateStyle: 'medium', timeZone: 'UTC' });
export const dateDemande = (iso: string) => {
  const valeur = new Date(iso);
  return Number.isNaN(valeur.getTime()) ? iso : calendrier.format(valeur);
};

const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });
export const montantDemande = (montant: number | string) => argent.format(Number(montant));

export function Statut({ value }: { value: StatutDemande }) {
  return <span className={`ws-status ws-status--${tons[value] ?? 'active'}`}>{statutLibelles[value] ?? value}</span>;
}

export function EnteteDemandes({ titre, description, retour, libelle }: {
  titre: string; description?: string; retour?: string; libelle?: string;
}) {
  return <header className="ws-heading">
    <div><h1>{titre}</h1>{description && <p>{description}</p>}</div>
    {retour && <Link className="ws-btn" to={retour}>{libelle ?? 'Retour aux demandes'}</Link>}
  </header>;
}

export function useChargement<T>(lire: (id: string, signal: AbortSignal) => Promise<T>, id = '') {
  const [resultat, setResultat] = useState<{ cle: string; data?: T; erreur?: string }>();
  const [tentative, setTentative] = useState(0);
  const cle = `${id}:${tentative}`;
  useEffect(() => {
    const controller = new AbortController();
    lire(id, controller.signal).then(data => {
      if (!controller.signal.aborted) setResultat({ cle, data });
    }).catch(cause => {
      if (!controller.signal.aborted) setResultat({ cle, erreur: erreurDemande(cause) });
    });
    return () => controller.abort();
  }, [lire, id, cle]);

  return {
    data: resultat?.cle === cle ? resultat.data : undefined,
    erreur: resultat?.cle === cle ? resultat.erreur : undefined,
    chargement: resultat?.cle !== cle,
    reessayer: () => setTentative(value => value + 1),
  };
}

export function EtatChargement({ erreur, reessayer }: { erreur?: string; reessayer: () => void }) {
  return <section className="ws-panel">
    {erreur
      ? <><p className="ws-error" role="alert">{erreur}</p><button className="ws-btn" type="button" onClick={reessayer}>Réessayer</button></>
      : <p role="status">Chargement…</p>}
  </section>;
}

export function CompteAReboursDemande({ tempsRestantSecondes, onExpire }: {
  tempsRestantSecondes: number; onExpire?: () => void;
}) {
  const initial = Math.max(0, Math.ceil(Number(tempsRestantSecondes) || 0));
  const [reste, setReste] = useState(initial);
  const expirationSignalee = useRef(false);

  useEffect(() => {
    setReste(initial);
    expirationSignalee.current = false;
    const timer = window.setInterval(() => {
      setReste(secondes => Math.max(0, secondes - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [initial]);

  useEffect(() => {
    if (reste !== 0 || expirationSignalee.current) return;
    expirationSignalee.current = true;
    onExpire?.();
  }, [reste, onExpire]);

  const heures = Math.floor(reste / 3600).toString().padStart(2, '0');
  const minutes = Math.floor((reste % 3600) / 60).toString().padStart(2, '0');
  const secondes = (reste % 60).toString().padStart(2, '0');

  return (
    <p
      className={reste === 0 ? 'demande-compte-a-rebours demande-compte-a-rebours-expire' : 'demande-compte-a-rebours'}
      role={reste === 0 ? 'status' : undefined}
    >
      {reste === 0
        ? 'Délai de réponse expiré.'
        : <>Temps restant pour répondre : <strong>{heures} h {minutes} min {secondes} s</strong></>}
    </p>
  );
}

export function FenetreDemande({ titre, occupe, fermer, children }: {
  titre: string; occupe: boolean; fermer: () => void; children: ReactNode;
}) {
  const fenetre = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = fenetre.current;
    if (element && !element.open) element.showModal();
  }, []);

  return <dialog ref={fenetre} className="demande-dialog" aria-labelledby="demande-dialog-titre" onClose={fermer}
    onCancel={event => { if (occupe) event.preventDefault(); }}>
    <h2 id="demande-dialog-titre">{titre}</h2>
    {children}
  </dialog>;
}

export function VerificationDemande({ id, action, confirmer, annuler, fenetre = true }: {
  id: string; action: ActionVerifiee; confirmer: (code: string) => Promise<void>;
  annuler: () => void; fenetre?: boolean;
}) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const [echeance, setEcheance] = useState(0);
  const [reste, setReste] = useState(0);
  const [essais, setEssais] = useState(0);
  const [maximum, setMaximum] = useState(3);
  const [bloque, setBloque] = useState(false);
  const renvoi = reste === 0 || bloque;
  const code = digits.join('');
  useEffect(() => {
    if (!echeance) return;
    function actualiser() {
      setReste(Math.max(0, Math.ceil((echeance - Date.now()) / 1000)));
    }
    const timer = window.setInterval(actualiser, 300);
    return () => window.clearInterval(timer);
  }, [echeance]);
  useEffect(() => { if (echeance) inputs.current[0]?.focus(); }, [echeance]);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const verrou = useRef(false);
  const titre = action === 'accepter' ? 'Vérifier pour accepter la demande' : 'Vérifier pour consulter la fiche client';

  async function executer(operation: () => Promise<void>) {
    if (verrou.current) return;
    verrou.current = true;
    setEnCours(true);
    setErreur('');
    try {
      await operation();
    } catch (cause) {
      setErreur(erreurDemande(cause));
    } finally {
      verrou.current = false;
      setEnCours(false);
    }
  }

  async function envoyerCode() {
    const reponse = await demanderCode(id, action);
    const duree = Math.max(0, Number(reponse?.expires_in ?? 120));
    setMaximum(Number(reponse?.max_attempts) || 3);
    setReste(duree);
    setEcheance(Date.now() + duree * 1000);
    setEssais(0);
    setBloque(false);
    setDigits(Array(6).fill(''));
  }

  function saisir(index: number, texte: string) {
    const chiffres = texte.replace(/\D/g, '').slice(0, 6 - index);
    if (texte && !chiffres) return;
    setDigits(anciens => {
      const suivants = [...anciens];
      if (!chiffres) suivants[index] = '';
      else Array.from(chiffres).forEach((valeur, offset) => { suivants[index + offset] = valeur; });
      return suivants;
    });
    if (chiffres) inputs.current[Math.min(5, index + chiffres.length)]?.focus();
    setErreur('');
  }

  async function verifier() {
    try {
      await confirmer(code);
    } catch (cause) {
      const message = erreurDemande(cause);
      const codeErreur = (cause as { code?: string } | null)?.code;
      if (codeErreur === 'CODE_INCORRECT' || /code incorrect/i.test(message)) {
        setEssais(n => n + 1);
        throw new Error('Code incorrect. Vérifiez les six chiffres.');
      } else if (codeErreur === 'CODE_TENTATIVES_MAX' || /tentatives atteint/i.test(message)) {
        setEssais(maximum);
        setBloque(true);
        throw new Error('Nombre maximal de tentatives atteint. Demandez un nouveau code.');
      } else if (codeErreur === 'CODE_EXPIRE' || /code.*expir/i.test(message)) {
        setEcheance(Date.now());
        setReste(0);
        setBloque(true);
        throw new Error('Le code a expiré. Demandez un nouveau code.');
      }
      throw cause;
    }
  }

  const formulaire = <form className="demande-verification verification-container" aria-busy={enCours}
    onSubmit={event => {
      event.preventDefault();
      if (!echeance) void executer(envoyerCode);
      else if (!renvoi && Date.now() < echeance && code.length === 6) void executer(verifier);
    }}>
    <div className="verification-intro"><p>{echeance
      ? 'Saisissez le code envoyé à votre adresse e-mail partenaire.'
      : 'Recevez un code sur votre adresse e-mail partenaire.'}</p></div>
    {echeance > 0 && <>
      <span className="verification-label">Code de vérification</span>
      <div className="code-inputs" role="group" aria-label="Code à six chiffres">
        {digits.map((chiffre, i) => <input key={i} ref={el => { inputs.current[i] = el; }}
          aria-label={`Chiffre ${i + 1}`} type="text" inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'} value={chiffre}
          disabled={enCours || renvoi} onFocus={e => e.currentTarget.select()}
          onChange={e => saisir(i, e.target.value)}
          onPaste={e => { e.preventDefault(); saisir(i, e.clipboardData.getData('text')); }}
          onKeyDown={e => {
            if ((e.key === 'Backspace' && !chiffre) || e.key === 'ArrowLeft') {
              e.preventDefault(); inputs.current[i - 1]?.focus();
            } else if (e.key === 'ArrowRight') { e.preventDefault(); inputs.current[i + 1]?.focus(); }
          }} />)}
      </div>
      <div className="verification-timer">{reste > 0
        ? <>Le code expire dans <strong>{String(Math.floor(reste / 60)).padStart(2,'0')}:{String(reste % 60).padStart(2,'0')}</strong></>
        : 'Le code a expiré.'}</div>
      <div className="verification-attempts">Tentatives utilisées : {essais}/{maximum}</div>
    </>}
    {erreur && <p className="verification-message" role="alert">{erreur}</p>}
    <button className="verification-button" type="submit"
      disabled={enCours || (!!echeance && (renvoi || code.length !== 6))}>
      {enCours ? 'En cours…' : echeance ? 'Vérifier le code' : 'Envoyer un code'} <span className="arrow" aria-hidden="true">→</span>
    </button>
    {echeance > 0 && <div className="resend-section"><p>Vous n’avez pas reçu le code ?</p>
      <button className="resend-button" type="button" disabled={enCours || !renvoi}
        onClick={() => void executer(envoyerCode)}>Renvoyer le code</button>
      {!renvoi && <span className="resend-info">Disponible après expiration ou lorsque la limite de tentatives est atteinte.</span>}
    </div>}
    <button className="resend-button demande-annuler" type="button" disabled={enCours} onClick={annuler}>Annuler</button>
  </form>;

  return fenetre ? <FenetreDemande titre={titre} occupe={enCours} fermer={annuler}>{formulaire}</FenetreDemande>
    : <section className="ws-panel"><h2>{titre}</h2>{formulaire}</section>;
}
