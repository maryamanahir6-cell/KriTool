import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { demanderCode, type ActionVerifiee, type StatutDemande } from './demandesPartenaire.api';
import CodeEmailCard from '../auth/components/CodeEmailCard';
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
  const [enCours, setEnCours] = useState(false);
  const titre = 'Vérifier votre session partenaire';
  const formulaire = <CodeEmailCard envoyer={() => demanderCode(id, action)}
    verifier={confirmer} annuler={annuler} occupe={setEnCours} />;

  return fenetre ? <FenetreDemande titre={titre} occupe={enCours} fermer={annuler}>{formulaire}</FenetreDemande>
    : <section className="ws-panel"><h2>{titre}</h2>{formulaire}</section>;
}
