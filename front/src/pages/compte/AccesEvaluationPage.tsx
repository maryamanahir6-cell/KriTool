import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import FormulaireReclamation from '../../features/reclamations/FormulaireReclamation';
import {
  listerDossiersReclamables, listerReclamations, telechargerPieceJointe,
} from '../../features/reclamations/reclamations.api';
import {
  statutsReclamation, type DossierReclamable, type Reclamation, type StatutReclamation,
} from '../../features/reclamations/reclamations.types';
import { dateDemande, erreurDemande } from '../../features/reservations/InterfaceDemandes';
import '../../features/reclamations/Reclamations.css';

/** Page « Réclamations » commune aux espaces client et partenaire (maquette : Suivi + Déposer). */
export default function ReclamationsPage() {
  const [params] = useSearchParams();
  const [statut, setStatut] = useState<StatutReclamation>('en_cours');
  const [reclamations, setReclamations] = useState<Reclamation[]>();
  const [dossiers, setDossiers] = useState<DossierReclamable[]>();
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');
  const [tentative, setTentative] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setReclamations(undefined);
    listerReclamations(statut, controller.signal)
      .then(data => { if (!controller.signal.aborted) { setReclamations(data); setErreur(''); } })
      .catch(cause => { if (!controller.signal.aborted) setErreur(erreurDemande(cause)); });
    return () => controller.abort();
  }, [statut, tentative]);

  useEffect(() => {
    const controller = new AbortController();
    listerDossiersReclamables(controller.signal)
      .then(data => { if (!controller.signal.aborted) setDossiers(data); })
      .catch(cause => { if (!controller.signal.aborted) setErreur(erreurDemande(cause)); });
    return () => controller.abort();
  }, [tentative]);

  const apresDepot = useCallback((_: Reclamation, texte: string) => {
    setMessage(texte);
    setStatut('en_cours');
    setTentative(value => value + 1); // recharge le suivi et retire le dossier déjà réclamé
  }, []);

  async function ouvrirPiece(reclamation: Reclamation) {
    try { await telechargerPieceJointe(reclamation); } catch (cause) { setErreur(erreurDemande(cause)); }
  }

  const avecFormulaire = (dossiers?.length ?? 0) > 0;

  return <div className="ws-page">
    <header className="ws-heading">
      <div>
        <h1>Réclamations</h1>
        <p>Signalez un problème sur une réservation. Votre demande est transmise confidentiellement à l’administrateur.</p>
      </div>
    </header>

    <div className={`workspace-claims${avecFormulaire ? ' workspace-claims--form' : ''}`}>
      <section className="ws-panel" aria-labelledby="reclamations-suivi">
        <header className="ws-panel-heading"><h2 id="reclamations-suivi">Suivi</h2></header>
        <div className="reclamations-barre">
          <label className="ws-filter">Statut
            <select value={statut} onChange={event => setStatut(event.target.value as StatutReclamation)}>
              {Object.entries(statutsReclamation).map(([valeur, libelle]) =>
                <option key={valeur} value={valeur}>{libelle}</option>)}
            </select>
          </label>
          {reclamations && <span className="reclamations-compteur" role="status">
            {reclamations.length} résultat{reclamations.length > 1 ? 's' : ''}
          </span>}
        </div>

        {erreur && <p className="ws-error" role="alert">{erreur}{' '}
          <button className="ws-btn" type="button" onClick={() => setTentative(value => value + 1)}>Réessayer</button>
        </p>}
        {!reclamations && !erreur && <p role="status">Chargement…</p>}
        {reclamations?.length === 0 && <p className="ws-empty">Aucune réclamation pour ce statut.</p>}

        {reclamations && reclamations.length > 0 && <ul className="reclamations-liste">
          {reclamations.map(item => <li key={item.id} className="reclamation-ligne">
            <h3>{item.sujet}</h3>
            <span className={`ws-status ws-status--${item.statut === 'resolue' ? 'positive' : 'active'}`}>
              {statutsReclamation[item.statut]}
            </span>
            <p>{item.reservation_reference} · {item.objet_nom} · {item.type_libelle}</p>
            <p>{item.description}</p>
            <p>Envoyée le {dateDemande(item.created_at.replace(' ', 'T') + 'Z')} · à propos de {item.cible_surnom}</p>
            {item.a_piece_jointe && <button className="ws-btn" type="button" onClick={() => ouvrirPiece(item)}>
              Télécharger la pièce jointe
            </button>}
          </li>)}
        </ul>}
      </section>

      {avecFormulaire && <section className="ws-panel" aria-labelledby="reclamations-depot">
        <header className="ws-panel-heading"><h2 id="reclamations-depot">Déposer une réclamation</h2></header>
        {message && <p className="ws-feedback" role="status">{message}</p>}
        <FormulaireReclamation dossiers={dossiers!} dossierInitial={params.get('rental')} onDeposee={apresDepot} />
      </section>}
    </div>
  </div>;
}
