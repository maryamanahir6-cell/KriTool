import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  accepterDemande,
  lireDemande,
  refuserDemande,
  type DemandeRecue,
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
  const { data, erreur, reessayer } = useChargement(lireDemande, id);
  const [miseAJour, setMiseAJour] = useState<DemandeRecue>();
  const [action, setAction] = useState<'accepter' | 'refuser' | null>(null);
  const [motif, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const refusEnCours = useRef(false);
  const [erreurRefus, setErreurRefus] = useState('');
  const [message, setMessage] = useState('');
  const demande = miseAJour ?? data;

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
                  onClick={() => setAction('accepter')}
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

          {action === 'accepter' && (
            <VerificationDemande
              id={id}
              action="accepter"
              annuler={() => setAction(null)}
              confirmer={async code => {
                await accepterDemande(id, code);
                appliquerDecision(
                  { ...demande, statut: 'confirmee' },
                  'Réservation confirmée.',
                );
              }}
            />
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
        </>
      )}
    </div>
  );
}

export default function DetailDemandePage() {
  const { rentalId = '' } = useParams();
  return <DetailDemande key={rentalId} id={rentalId} />;
}