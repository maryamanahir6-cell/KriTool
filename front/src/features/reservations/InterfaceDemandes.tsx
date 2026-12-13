import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { demanderCode, type ActionVerifiee, type StatutDemande } from './demandesPartenaire.api';
import './InterfaceDemandes.css';

export const statutLibelles: Record<StatutDemande, string> = {
  en_attente: 'En attente',
  confirmee: 'Confirmée',
  refusee: 'Refusée',
  expiree: 'Expirée',
  annulee: 'Annulée',
  en_cours: 'En cours',
  terminee: 'Terminée',
};

const tons = { en_attente: 'pending', confirmee: 'positive', refusee: 'negative', expiree: 'negative', en_cours: 'active', terminee: 'positive', annulee: 'negative' };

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

export function CompteAReboursDemande({ dateLimite, onExpire }: {
  dateLimite: string;
  onExpire: () => void;
}) {
  const [secondesRestantes, setSecondesRestantes] = useState(() =>
    Math.max(0, Math.ceil((Date.parse(dateLimite) - Date.now()) / 1000))
  );

  useEffect(() => {
    let actif = true;

    function actualiser() {
      const secondes = Math.max(
        0,
        Math.ceil((Date.parse(dateLimite) - Date.now()) / 1000),
      );

      if (!actif) return;
      setSecondesRestantes(secondes);
      if (secondes === 0) onExpire();
    }

    actualiser();
    const intervalle = window.setInterval(actualiser, 1000);

    return () => {
      actif = false;
      window.clearInterval(intervalle);
    };
  }, [dateLimite, onExpire]);

  if (secondesRestantes === 0) {
    return <p role="status">La demande a expiré.</p>;
  }

  const heures = Math.floor(secondesRestantes / 3600);
  const minutes = Math.floor((secondesRestantes % 3600) / 60);
  const secondes = secondesRestantes % 60;

  return (
    <p role="status" aria-live="polite">
      Temps restant · {heures} h {minutes} min {secondes} s
      {secondesRestantes <= 3600 && (
        <>
          <br />
          <strong>Attention : moins d’une heure restante.</strong>
        </>
      )}
    </p>
  );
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
  const [codeEnvoye, setCodeEnvoye] = useState(false);
  const [code, setCode] = useState('');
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
    await demanderCode(id, action);
    setCode('');
    setCodeEnvoye(true);
  }

  const formulaire = <form className="ws-form demande-verification" aria-busy={enCours} onSubmit={event => {
    event.preventDefault();
    if (codeEnvoye && /^[0-9]{6}$/.test(code)) void executer(() => confirmer(code));
  }}>
    {codeEnvoye ? <>
      <p role="status">Code envoyé à l’adresse e-mail de votre compte partenaire.</p>
      <label>Code de vérification
        <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
          value={code} onChange={event => setCode(event.target.value)} disabled={enCours} required />
      </label>
    </> : <p>Recevez un code sur l’adresse e-mail de votre compte partenaire.</p>}
    {erreur && <p className="ws-error" role="alert">{erreur}</p>}
    <div className="ws-actions">
      <button className="ws-btn" type="button" disabled={enCours} onClick={annuler}>Annuler</button>
      {codeEnvoye && <button className="ws-btn" type="button" disabled={enCours} onClick={() => void executer(envoyerCode)}>Renvoyer le code</button>}
      {codeEnvoye
        ? <button className="ws-btn ws-btn--primary" type="submit" disabled={enCours}>Vérifier le code</button>
        : <button className="ws-btn ws-btn--primary" type="button" disabled={enCours}
            onClick={() => void executer(envoyerCode)}>Envoyer un code</button>}
    </div>
  </form>;

  return fenetre ? <FenetreDemande titre={titre} occupe={enCours} fermer={annuler}>{formulaire}</FenetreDemande>
    : <section className="ws-panel"><h2>{titre}</h2>{formulaire}</section>;
}
