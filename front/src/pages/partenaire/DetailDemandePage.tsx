import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import NotificationPartenaire from '../../components/partner/NotificationPartenaire';
import {
  accepterDemande,
  lireDemande,
  listerDemandes,
  refuserDemande,
  type DemandeRecue,
} from '../../features/reservations/demandesPartenaire.api';
import {
  CompteAReboursDemande,
  dateDemande,
  statutLibelles,
  erreurDemande,
  EtatChargement,
  FenetreDemande,
  montantDemande,
  Statut,
  useChargement,
  VerificationDemande,
} from '../../features/reservations/InterfaceDemandes';

import { FicheClientVerifiee } from './FicheClientPage';
import { LockKeyhole, Package, UserRound, FileText, ArrowLeft, Check, CheckCheck, X, Ban, Clock3, Activity, CalendarDays, Coins, Truck, Tag, ClipboardList } from 'lucide-react';
import './DetailDemandePage.css';

function PhotoReservation({ demande }: { demande: DemandeRecue }) {
  const [image, setImage] = useState(demande.photo_url);
  const [echec, setEchec] = useState(false);
  useEffect(() => {
    if (demande.photo_url) return;
    const controle = new AbortController();
    listerDemandes(controle.signal).then(liste => {
      if (!controle.signal.aborted) setImage(liste.find(item => item.id === demande.id)?.photo_url);
    }).catch(() => {});
    return () => controle.abort();
  }, [demande.id, demande.photo_url]);
  return <div className="dossier-photo">
    {image && !echec ? <img src={image} alt={demande.equipement_nom} onError={() => setEchec(true)} />
      : <Package size={36} aria-label="Photo indisponible" />}
  </div>;
}

function modeTransport(mode: string | null | undefined, livraison: DemandeRecue['livraison_aller']) {
  if (mode === 'livraison') return 'Par livraison';
  if (mode === 'main' || mode === 'retrait') return 'En main propre';
  if (livraison === true || livraison === 1 || livraison === '1') return 'Par livraison';
  if (livraison === false || livraison === 0 || livraison === '0') return 'En main propre';
  return 'Non renseigné';
}

function montantDisponible(valeur: number | string | null | undefined) {
  if (valeur == null || String(valeur).trim() === '') return null;
  const nombre = Number(valeur);
  return Number.isFinite(nombre) ? nombre : null;
}

function ConditionsReservation({ demande: d }: { demande: DemandeRecue }) {
  const location = montantDisponible(d.prix_total);
  const livraison = montantDisponible(d.frais_livraison);
  const total = montantDisponible(d.montant_total) ??
    (location !== null && livraison !== null ? location + livraison : null);
  const afficherMontant = (n: number | null) => n === null ? 'Non renseigné' : montantDemande(n);
  const tarif = [
    ['Tarif par jour', montantDisponible(d.prix_par_jour)],
    ['Location', location],
    ['Frais de livraison', livraison],
    ['Caution', montantDisponible(d.caution_montant ?? d.caution)],
  ] as const;
  return <div className="dossier-conditions">
    <section><h3><Truck size={17} />Remise et retour</h3><dl>
      <div><dt>Récupération</dt><dd>{modeTransport(d.mode_recuperation ?? d.mode_remise, d.livraison_aller)}</dd></div>
      <div><dt>Retour</dt><dd>{modeTransport(d.mode_retour, d.livraison_retour)}</dd></div>
      <div><dt>Paiement</dt><dd>{d.mode_paiement === 'en_ligne' ? 'En ligne' : d.mode_paiement === 'main' ? 'En main propre' : 'Non renseigné'}</dd></div>
    </dl></section>
    <section><h3><Tag size={17} />Détail du prix</h3><dl>
      {tarif.map(([libelle, n]) => <div key={libelle}><dt>{libelle}</dt><dd>{afficherMontant(n)}</dd></div>)}
    </dl></section>
    <div className="dossier-total"><span><Coins size={17} />Total de la réservation</span><strong>{afficherMontant(total)}</strong></div>
  </div>;
}

const etats = {
  en_attente: { Icone: Clock3, texte: 'Votre décision est attendue.' },
  confirmee: { Icone: Check, texte: 'La réservation a été acceptée.' },
  en_cours: { Icone: Activity, texte: 'La location est en cours.' },
  terminee: { Icone: CheckCheck, texte: 'La période de location est terminée.' },
  refusee: { Icone: X, texte: 'La demande de réservation a été refusée.' },
  annulee: { Icone: Ban, texte: 'La réservation a été annulée.' },
};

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
  const [ficheOuverte, ouvrirFiche] = useState(false);
  const etat = demande ? etats[demande.statut] : undefined;
  const IconeEtat = etat?.Icone ?? FileText;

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
    <div className="ws-page dossier-page">
      <Link className="dossier-retour" to="/partner/demandes"><ArrowLeft size={17} />Retour aux demandes</Link>
      <header className="dossier-titre"><span><CalendarDays size={32} /><Clock3 className="dossier-mini-clock" size={18} /></span>
        <div><h1>Détail de la demande</h1>{demande && <p>{demande.reference}</p>}</div>
      </header>

      {!demande ? (
        <EtatChargement erreur={erreur} reessayer={reessayer} />
      ) : (
        <>
          {message && <NotificationPartenaire message={message} onDismiss={() => setMessage('')} />}

<<<<<<< HEAD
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
=======
          <div className="dossier-colonnes">
            <section className="ws-panel dossier-reservation">
              <header className="ws-panel-heading"><h2><ClipboardList size={20} /> Réservation</h2><Statut value={demande.statut} /></header>
              <div className="dossier-produit"><PhotoReservation demande={demande} /><div>
                <h3>{demande.equipement_nom}</h3>
                <dl className="dossier-faits">
                  <div><dt><CalendarDays size={15} />Date de début</dt><dd>{dateDemande(demande.date_debut)}</dd></div>
                  <div><dt><CalendarDays size={15} />Date de fin</dt><dd>{dateDemande(demande.date_fin)}</dd></div>
                </dl>
              </div></div>
              <ConditionsReservation demande={demande} />
              {demande.statut === 'refusee' && demande.motif_refus && <div className="dossier-motif"><strong>Motif du refus</strong><p>{demande.motif_refus}</p></div>}
{demande.statut === 'en_attente' && (
            <div className="ws-actions">
              <button
                className="ws-btn ws-btn--primary"
                type="button"
                onClick={() => setAction('accepter')}
              >
                <Check size={17} /> Accepter la demande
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
                <X size={17} /> Refuser
              </button>
            </div>
>>>>>>> origin/94-modifications-de-l-interface-partenaire
          )}
            </section>

            <div className="dossier-droite">
              <section className={'ws-panel dossier-etat etat-' + demande.statut} aria-live="polite">
                <h2><Activity size={18} />Statut de la demande</h2><span className="dossier-symbole"><IconeEtat size={26} /></span>
                <strong>{statutLibelles[demande.statut]}</strong><p>{etat?.texte}</p>
              </section>
            <aside className="ws-panel dossier-client" aria-label="Fiche client">
              {!ficheOuverte && (
                <>
                  <header className="dossier-identite">
                    <span><UserRound size={24} aria-hidden="true" /></span>
                    <div><small>Fiche client</small><h2>{demande.client_surnom}</h2></div>
                  </header>
                  <button className="ws-btn ws-btn--primary" type="button" onClick={() => ouvrirFiche(true)}>
                    <LockKeyhole size={16} /> Voir la fiche client
                  </button>
                </>
              )}
              {ficheOuverte && <FicheClientVerifiee key={id} id={id} fermer={() => ouvrirFiche(false)} />}
            </aside>
            </div>
          </div>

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
