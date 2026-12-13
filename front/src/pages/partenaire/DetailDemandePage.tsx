import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  accepterDemande,
  lireDemande,
  refuserDemande,
  statutVerification2fa,
  type DemandeRecue,
  verifierCodeSession,
} from '../../features/reservations/demandesPartenaire.api';
import {
  CompteAReboursDemande,
  dateDemande,
  EnteteDemandes,
  erreurDemande,
  EtatChargement,
  FenetreDemande,
  montantDemande,
  Statut,
  useChargement,
  VerificationDemande,
} from '../../features/reservations/InterfaceDemandes';

function DetailDemande({ id }: { id: string }) {
  const navigate = useNavigate();
  const { data, erreur, reessayer } = useChargement(lireDemande, id);
  const [sessionVerifiee, setSessionVerifiee] = useState<boolean>();
  const [erreurSession, setErreurSession] = useState('');
  const [miseAJour, setMiseAJour] = useState<DemandeRecue>();
  const [action, setAction] = useState<'refuser' | null>(null);
  const [motif, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const refusEnCours = useRef(false);
  const [erreurRefus, setErreurRefus] = useState('');
  const [message, setMessage] = useState('');
  const [envoiAcceptation, setEnvoiAcceptation] = useState(false);
  const acceptationEnCours = useRef(false);
  const [erreurAcceptation, setErreurAcceptation] = useState('');
  const demande = miseAJour ?? data;

  useEffect(() => {
    let actif = true;
    statutVerification2fa(id)
      .then(({ verifie }) => {
        if (actif) setSessionVerifiee(verifie);
      })
      .catch(cause => {
        if (actif) setErreurSession(erreurDemande(cause));
      });
    return () => { actif = false; };
  }, [id]);

  function appliquerDecision(resultat: DemandeRecue, confirmation: string) {
    setMiseAJour(resultat);
    setAction(null);
    setMessage(confirmation);
  }

  async function refuser() {
    if (!demande || !motif.trim() || refusEnCours.current) return;

    refusEnCours.current = true;
    setEnvoi(true);
    setErreurRefus('');

    try {
      const motifRefus = motif.trim();
      await refuserDemande(id, motifRefus);
      appliquerDecision(
        { ...demande, statut: 'refusee', motif_refus: motifRefus },
        'Demande refusée.',
      );
    } catch (cause) {
      setErreurRefus(erreurDemande(cause));
    } finally {
      refusEnCours.current = false;
      setEnvoi(false);
    }
  }

  async function accepter() {
    if (!demande || acceptationEnCours.current) return;

    acceptationEnCours.current = true;
    setEnvoiAcceptation(true);
    setErreurAcceptation('');

    try {
      await accepterDemande(id);
      appliquerDecision(
        { ...demande, statut: 'confirmee' },
        'Réservation confirmée.',
      );
    } catch (cause) {
      setErreurAcceptation(erreurDemande(cause));
    } finally {
      acceptationEnCours.current = false;
      setEnvoiAcceptation(false);
    }
  }

  if (sessionVerifiee === undefined) {
    return <div className="ws-page"><EtatChargement erreur={erreurSession} reessayer={() => {
      setErreurSession('');
      setSessionVerifiee(undefined);
      void statutVerification2fa(id)
        .then(({ verifie }) => setSessionVerifiee(verifie))
        .catch(cause => setErreurSession(erreurDemande(cause)));
    }} /></div>;
  }

  if (!sessionVerifiee) {
    return (
      <div className="ws-page">
        <EnteteDemandes titre="Vérifier la demande" retour="/partner/demandes" />
        <VerificationDemande
          id={id}
          action="session"
          fenetre={false}
          annuler={() => navigate('/partner/demandes')}
          confirmer={async code => {
            await verifierCodeSession(id, code);
            setSessionVerifiee(true);
            reessayer();
          }}
        />
      </div>
    );
  }

  return (
    <div className="ws-page">
      <EnteteDemandes
        titre={demande?.equipement_nom ?? 'Détail de la demande'}
        description={demande?.reference}
        retour="/partner/demandes"
      />

      {!demande ? (
        <EtatChargement erreur={erreur} reessayer={reessayer} />
      ) : (
        <>
          {message && <p className="ws-feedback" role="status">{message}</p>}

          <div className="ws-grid demandes-detail-grille">
            <section className="ws-panel">
              <div className="ws-panel-heading">
                <h2>Réservation</h2>
                <Statut value={demande.statut} />
              </div>
              <dl className="ws-facts">
                <div>
                  <dt>Période</dt>
                  <dd>Du {dateDemande(demande.date_debut)} au {dateDemande(demande.date_fin)}</dd>
                </div>
                {demande.quantite != null && (
                  <div><dt>Quantité</dt><dd>{demande.quantite}</dd></div>
                )}
                {demande.mode_remise && (
                  <div>
                    <dt>Mode de remise</dt>
                    <dd>{demande.mode_remise === 'livraison' ? 'Livraison' : 'Retrait'}</dd>
                  </div>
                )}
                {demande.montant_total != null && (
                  <div><dt>Montant</dt><dd>{montantDemande(demande.montant_total)}</dd></div>
                )}
                {demande.caution != null && (
                  <div><dt>Caution</dt><dd>{montantDemande(demande.caution)}</dd></div>
                )}
                {demande.motif_refus && (
                  <div><dt>Motif du refus</dt><dd>{demande.motif_refus}</dd></div>
                )}
              </dl>
            </section>

            <section className="ws-panel">
              <h2>Client</h2>
              <p>{demande.client_surnom}</p>
              <Link className="ws-btn" to={`/partner/demandes/${id}/client`}>
                Voir la fiche client
              </Link>
            </section>
          </div>

          {demande.statut === 'en_attente' && (
            <>
              {demande.date_limite_reponse && (
                <CompteAReboursDemande
                  dateLimite={demande.date_limite_reponse}
                  onExpire={() => setMiseAJour({ ...demande, statut: 'expiree' })}
                />
              )}
              <div className="ws-actions">
                <button
                  className="ws-btn ws-btn--primary"
                  type="button"
                  disabled={envoiAcceptation}
                  onClick={() => void accepter()}
                >
                  Accepter la demande
                </button>
                <button
                  className="ws-btn"
                  type="button"
                  onClick={() => {
                    setMotif('');
                    setErreurRefus('');
                    setAction('refuser');
                  }}
                >
                  Refuser
                </button>
              </div>
            </>
          )}

          {action === 'refuser' && (
            <FenetreDemande
              titre="Refuser la demande ?"
              occupe={envoi}
              fermer={() => setAction(null)}
            >
              <form
                className="ws-form"
                aria-busy={envoi}
                onSubmit={event => {
                  event.preventDefault();
                  void refuser();
                }}
              >
                <p>{demande.reference} · {demande.equipement_nom}</p>

                <label>
                  Motif du refus
                  <textarea
                    rows={4}
                    required
                    maxLength={255}
                    value={motif}
                    disabled={envoi}
                    onChange={event => setMotif(event.target.value)}
                  />
                </label>

                {erreurRefus && <p className="ws-error" role="alert">{erreurRefus}</p>}

                <div className="ws-actions">
                  <button
                    className="ws-btn"
                    type="button"
                    disabled={envoi}
                    onClick={() => setAction(null)}
                  >
                    Annuler
                  </button>
                  <button
                    className="ws-btn ws-btn--primary"
                    type="submit"
                    disabled={envoi || !motif.trim()}
                  >
                    {envoi ? 'Envoi…' : 'Confirmer le refus'}
                  </button>
                </div>
              </form>
            </FenetreDemande>
          )}

          {erreurAcceptation && <p className="ws-error" role="alert">{erreurAcceptation}</p>}
        </>
      )}
    </div>
  );
}

export default function DetailDemandePage() {
  const { rentalId = '' } = useParams();
  return <DetailDemande key={rentalId} id={rentalId} />;
}