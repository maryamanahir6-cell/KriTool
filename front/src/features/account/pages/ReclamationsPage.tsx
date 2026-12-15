import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Info,
  Megaphone,
  MessageSquareWarning,
  SquarePen,
} from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import FormulaireReclamation from '../../reclamations/FormulaireReclamation';
import {
  consulterReclamation, listerDossiersReclamables, listerReclamations, telechargerPieceJointe,
} from '../../reclamations/reclamations.api';
import {
  statutsReclamation, type DossierReclamable, type Reclamation, type StatutReclamation,
} from '../../reclamations/reclamations.types';
import { dateDemande, erreurDemande } from '../../reservations/InterfaceDemandes';
import '../../reclamations/Reclamations.css';

/** Page « Réclamations » commune aux espaces client et partenaire (Suivi + Déposer). */
export default function ReclamationsPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const espacePartenaire = location.pathname.startsWith('/partner');
  const espace = espacePartenaire ? 'partenaire' : 'client';
  const cheminEspace = espacePartenaire ? '/partner/overview' : '/dashboard/overview';
  const [statut, setStatut] = useState<StatutReclamation>('en_cours');
  const idCible = params.get('reclamation');
  const [cible, setCible] = useState<Reclamation | null>(null);
  const dossierCible = useRef<HTMLLIElement>(null);
  const [erreurCible, setErreurCible] = useState('');
  const [reclamations, setReclamations] = useState<Reclamation[]>();
  const [dossiers, setDossiers] = useState<DossierReclamable[]>();
  const [erreur, setErreur] = useState('');
  const [erreurDossiers, setErreurDossiers] = useState('');
  const [message, setMessage] = useState('');
  const [tentative, setTentative] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setReclamations(undefined);
    listerReclamations(statut, controller.signal, espace)
      .then(data => { if (!controller.signal.aborted) { setReclamations(data); setErreur(''); } })
      .catch(cause => { if (!controller.signal.aborted) setErreur(erreurDemande(cause)); });
    return () => controller.abort();
  }, [statut, tentative, espace]);

  useEffect(() => {
    const controller = new AbortController();
    listerDossiersReclamables(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setDossiers(data.filter(dossier => dossier.mon_role === espace));
          setErreurDossiers('');
        }
      })
      .catch(cause => {
        if (!controller.signal.aborted) setErreurDossiers(erreurDemande(cause));
      });
    return () => controller.abort();
  }, [tentative, espace]);

  useEffect(() => {
    setCible(null);
    setErreurCible('');
    if (!idCible || !/^[1-9][0-9]*$/.test(idCible)) return;
    const controller = new AbortController();
    consulterReclamation(idCible, controller.signal, espace)
      .then(item => {
        if (controller.signal.aborted) return;
        setCible(item);
        setStatut(item.statut);
      })
      .catch(cause => {
        if (!controller.signal.aborted) setErreurCible(erreurDemande(cause));
      });

    return () => controller.abort();
  }, [idCible, tentative, espace]);

  const affichees = cible?.statut === statut && String(cible.id) === idCible
    ? [cible, ...(reclamations ?? []).filter(item => item.id !== cible.id)]
    : reclamations;

  useEffect(() => {
    if (cible?.statut === statut && String(cible.id) === idCible) {
      dossierCible.current?.scrollIntoView({ block: 'nearest' });
      dossierCible.current?.focus({ preventScroll: true });
    }
  }, [cible, idCible, statut]);

  const apresDepot = useCallback((_: Reclamation, texte: string) => {
    setMessage(texte);
    setStatut('en_cours');
    setTentative(value => value + 1);
  }, []);

  async function ouvrirPiece(reclamation: Reclamation) {
    try { await telechargerPieceJointe(reclamation); } catch (cause) { setErreur(erreurDemande(cause)); }
  }

  return (
    <div className={`ws-page reclamations-page ${espacePartenaire ? 'reclamations-page--partner' : 'reclamations-page--client'}`}>
      <header className="reclamations-hero">
        <span className="reclamations-hero__badge" aria-hidden="true">
          <MessageSquareWarning size={28} strokeWidth={2} />
        </span>
        <div className="reclamations-hero__copy">
          <nav className="reclamations-ariane" aria-label="Fil d’Ariane">
            <Link to={cheminEspace}>{espacePartenaire ? 'Espace partenaire' : 'Espace client'}</Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page">Réclamations</span>
          </nav>
          <h1>Réclamations</h1>
          <p>
            {espacePartenaire
              ? 'Nous sommes à votre écoute · Suivez vos litiges et demandes d’assistance partenaire'
              : 'Nous sommes à votre écoute · Suivez vos dossiers et signalez un problème'}
          </p>
        </div>
        <span className="reclamations-hero__art" aria-hidden="true">
          <Megaphone size={42} strokeWidth={1.8} />
        </span>
      </header>

      <div className="workspace-claims workspace-claims--form">
        <section className="ws-panel reclamations-card" aria-labelledby="reclamations-suivi">
          <header className="reclamations-card__header">
            <span className="reclamations-card__icon" aria-hidden="true">
              <ClipboardList size={20} />
            </span>
            <div>
              <h2 id="reclamations-suivi">Suivi</h2>
              <p>Consultez le statut de votre réclamation</p>
            </div>
          </header>

          <div className="reclamations-barre">
            <label className="reclamations-status-filter">
              <span className="reclamations-status-filter__label">Statut</span>
              <span className="reclamations-status-filter__control">
                <span
                  className={`reclamations-status-dot reclamations-status-dot--${statut}`}
                  aria-hidden="true"
                />
                <select value={statut} onChange={event => setStatut(event.target.value as StatutReclamation)}>
                  {Object.entries(statutsReclamation).map(([valeur, libelle]) =>
                    <option key={valeur} value={valeur}>{valeur === 'resolue' ? 'Résolues' : libelle}</option>)}
                </select>
              </span>
            </label>
            {reclamations && (
              <span className="reclamations-compteur" role="status">
                <CheckCircle2 size={15} aria-hidden="true" />
                {reclamations.length} résultat{reclamations.length > 1 ? 's' : ''}
              </span>
            )}
          </div>

          {erreurCible && <p className="ws-error" role="alert">{erreurCible}</p>}
          {erreur && <p className="ws-error" role="alert">{erreur}{' '}
            <button className="ws-btn" type="button" onClick={() => setTentative(value => value + 1)}>Réessayer</button>
          </p>}
          {!reclamations && !erreur && <p className="reclamations-loading" role="status">Chargement…</p>}
          {affichees?.length === 0 && (
            <div className="reclamations-empty-box" role="status">
              <Info size={18} aria-hidden="true" />
              <span>Aucune réclamation pour ce statut.</span>
            </div>
          )}

          {affichees && affichees.length > 0 && <ul className="reclamations-liste">
            {affichees.map(item => <li key={item.id} className="reclamation-ligne"
              ref={String(item.id) === idCible ? dossierCible : undefined}
              tabIndex={String(item.id) === idCible ? -1 : undefined}
              aria-current={String(item.id) === idCible ? 'true' : undefined}>
              <h3>{item.sujet}</h3>
              <span className={`ws-status ws-status--${item.statut === 'resolue' ? 'positive' : 'active'}`}>
                {statutsReclamation[item.statut]}
              </span>
              <p>{item.reservation_reference} · {item.objet_nom} · {item.type_libelle}</p>
              <p>{item.description}</p>
              <p className="reclamation-date">
                Envoyée le {dateDemande(item.created_at.replace(' ', 'T') + 'Z')} · à propos de {item.cible_surnom}
              </p>
              {item.a_piece_jointe && <button className="ws-btn" type="button" onClick={() => ouvrirPiece(item)}>
                Télécharger la pièce jointe
              </button>}
            </li>)}
          </ul>}
        </section>

        <section className="ws-panel reclamations-card" aria-labelledby="reclamations-depot">
          <header className="reclamations-card__header">
            <span className="reclamations-card__icon" aria-hidden="true">
              <SquarePen size={20} />
            </span>
            <div>
              <h2 id="reclamations-depot">Déposer une réclamation</h2>
              <p>Décrivez votre problème, nous vous répondrons rapidement</p>
            </div>
          </header>

          {message && <p className="ws-feedback" role="status">{message}</p>}
          {erreurDossiers && <p className="ws-error" role="alert">{erreurDossiers}{' '}
            <button className="ws-btn" type="button" onClick={() => setTentative(value => value + 1)}>Réessayer</button>
          </p>}
          {!dossiers && !erreurDossiers && <p className="reclamations-loading" role="status">Chargement des dossiers…</p>}
          {dossiers && <FormulaireReclamation dossiers={dossiers} dossierInitial={params.get('rental')} onDeposee={apresDepot} />}
        </section>
      </div>
    </div>
  );
}