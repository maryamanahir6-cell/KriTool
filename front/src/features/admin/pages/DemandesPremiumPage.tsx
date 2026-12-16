import { libelleDureePremium } from "../../partner/api/premium.api";
import { getSessionToken } from '../../auth/sessionToken';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  afficherDemandePremium, deciderDemandePremium, demandes, listerDemandesPremium, paiements,
  type DemandePremiumAdmin, type FiltresPremium,
} from '../admin.api';
import {
  BadgeCheck, CalendarCheck, CalendarDays, CheckCircle2, Clock3, Coins,
  CreditCard, FileText, Filter, Flag, Handshake, Hourglass, Image as ImageIcon,
  Link2, List, Megaphone, Package, Star, TrendingUp, X,
} from 'lucide-react';
import './DemandesPremiumPage.css';

const aucunFiltre: FiltresPremium = { statut_demande: '', statut_paiement: '' };
const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });
const calendrier = new Intl.DateTimeFormat('fr-MA', { dateStyle: 'medium', timeZone: 'Africa/Casablanca' });

function date(valeur?: string) {
  if (!valeur) return '—';
  const jour = new Date(valeur);
  return Number.isNaN(jour.getTime()) ? valeur : calendrier.format(jour);
}

function duree(semaines?: number) {
  if (semaines == null) return '—';
  return libelleDureePremium(semaines);
}

function message(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Une erreur est survenue.';
}

function Statut({ value, labels }: { value: string; labels: Record<string, string> }) {
  return <span className="k-admin-status" data-statut={value}>{labels[value] ?? (value || 'Non renseigné')}</span>;
}

function Detail({ id, fermer, actualiser }: {
  id: number | string;
  fermer: () => void;
  actualiser: (message: string) => void;
}) {
  const fenetre = useRef<HTMLDialogElement>(null);
  const traitement = useRef(false);
  const [demande, setDemande] = useState<DemandePremiumAdmin>();
  const [decision, setDecision] = useState<'accepter' | 'refuser' | null>(null);
  const [motif, setMotif] = useState('');
  const [erreur, setErreur] = useState('');
  const [tentative, setTentative] = useState(0);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    const element = fenetre.current;
    if (element && !element.open) element.showModal();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    afficherDemandePremium(id, controller.signal).then(item => {
      if (!controller.signal.aborted) setDemande(item);
    }).catch(cause => {
      if (!controller.signal.aborted) setErreur(message(cause));
    });
    return () => controller.abort();
  }, [id, tentative]);

  async function confirmer() {
    if (!decision || traitement.current || (decision === 'refuser' && !motif.trim())) return;
    traitement.current = true;
    setEnCours(true);
    setErreur('');
    try {
      await deciderDemandePremium(id, decision, motif.trim());
      actualiser(decision === 'accepter'
        ? 'Demande acceptée. Le paiement et l’activation Premium sont traités séparément.'
        : 'Demande refusée.');
    } catch (cause) {
      setErreur(message(cause));
    } finally {
      traitement.current = false;
      setEnCours(false);
    }
  }

  return (
    <dialog ref={fenetre} className="k-admin-dialog k-premium-detail-dialog" aria-labelledby="premium-details"
      onClose={fermer} onCancel={event => { if (traitement.current) event.preventDefault(); }}>
      <div className="k-premium-detail__header">
        <h2 id="premium-details">{demande?.reference ?? 'Détail de la demande'}</h2>
        <button type="button" className="k-admin-button" onClick={fermer} disabled={enCours}>
          <X size={15} aria-hidden="true" /> Fermer
        </button>
      </div>
      {erreur && <p className="k-admin-error" role="alert">{erreur}</p>}
      {!demande ? (
        erreur ? <button className="k-admin-button" onClick={() => { setErreur(''); setTentative(n => n + 1); }}>Réessayer</button>
          : <p role="status">Chargement du dossier…</p>
      ) : (
        <>
          <dl className="k-premium-detail__grid">
            <div className="k-premium-detail__card">
              <i><CalendarDays size={18} aria-hidden="true" /></i>
              <span><dt>Date de demande</dt><dd>{date(demande.date_demande)}</dd></span>
            </div>
            <div className="k-premium-detail__card">
              <i><Handshake size={18} aria-hidden="true" /></i>
              <span><dt>Partenaire</dt><dd>{demande.partenaire}{demande.partenaireEmail && <small>{demande.partenaireEmail}</small>}</dd></span>
            </div>
            <div className="k-premium-detail__card">
              <i><Megaphone size={18} aria-hidden="true" /></i>
              <span className="k-premium-detail__announcement">
                <dt>Annonce</dt>
                <dd>
                  {demande.annonceImage && <img src={demande.annonceImage} alt="" loading="lazy"
                    onError={event => { event.currentTarget.hidden = true; }} />}
                  {demande.annonce}
                </dd>
              </span>
            </div>
            <div className="k-premium-detail__card">
              <i><Package size={18} aria-hidden="true" /></i>
              <span><dt>Forfait</dt><dd>{demande.forfait ?? duree(demande.duree)}</dd></span>
            </div>
            <div className="k-premium-detail__card">
              <i><Clock3 size={18} aria-hidden="true" /></i>
              <span><dt>Durée du forfait</dt><dd>{duree(demande.duree)}</dd></span>
            </div>
            <div className="k-premium-detail__card">
              <i><Coins size={18} aria-hidden="true" /></i>
              <span><dt>Montant</dt><dd>{demande.montant == null ? '—' : argent.format(demande.montant)}</dd></span>
            </div>
            <div className="k-premium-detail__card k-premium-detail__card--success">
              <i><BadgeCheck size={18} aria-hidden="true" /></i>
              <span><dt>Statut de la demande</dt><dd><Statut value={demande.statut_demande} labels={demandes} /></dd></span>
            </div>
            <div className="k-premium-detail__card k-premium-detail__card--payment">
              <i><CreditCard size={18} aria-hidden="true" /></i>
              <span><dt>Statut du paiement</dt><dd><Statut value={demande.statut_paiement} labels={paiements} /></dd></span>
            </div>
            <div className="k-premium-detail__card">
              <i><Link2 size={18} aria-hidden="true" /></i>
              <span><dt>Référence de paiement</dt><dd>{demande.reference_paiement ?? '—'}</dd></span>
            </div>
            <div className="k-premium-detail__card">
              <i><CalendarCheck size={18} aria-hidden="true" /></i>
              <span><dt>Date de traitement</dt><dd>{date(demande.date_traitement)}</dd></span>
            </div>
            <div className="k-premium-detail__card k-premium-detail__card--premium">
              <i><Star size={18} aria-hidden="true" /></i>
              <span><dt>Début du Premium</dt><dd>{date(demande.premium_debut)}</dd></span>
            </div>
            <div className="k-premium-detail__card">
              <i><Flag size={18} aria-hidden="true" /></i>
              <span><dt>Fin du Premium</dt><dd>{date(demande.premium_fin)}</dd></span>
            </div>
            {demande.motif_refus && (
              <div className="k-premium-detail__card k-premium-detail__card--wide">
                <i><X size={18} aria-hidden="true" /></i>
                <span><dt>Motif du refus</dt><dd>{demande.motif_refus}</dd></span>
              </div>
            )}
          </dl>
          {demande.statut_demande === 'en_attente' && (
            decision ? (
              <form className="k-admin-confirm" onSubmit={event => { event.preventDefault(); void confirmer(); }}>
                <h3>{decision === 'accepter' ? 'Confirmer l’acceptation' : 'Confirmer le refus'}</h3>
                {decision === 'accepter' ? <p>L’acceptation enregistre uniquement la décision administrative.</p> : (
                  <label>Motif du refus
                    <textarea rows={3} required value={motif} onChange={event => setMotif(event.target.value)} disabled={enCours} />
                  </label>
                )}
                <div className="k-admin-actions">
                  <button className="k-admin-button" type="button" disabled={enCours} onClick={() => setDecision(null)}>Annuler</button>
                  <button className="k-admin-button k-admin-primary" type="submit"
                    disabled={enCours || (decision === 'refuser' && !motif.trim())}>
                    {enCours ? 'Enregistrement…' : 'Confirmer'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="k-admin-actions">
                <button className="k-admin-button k-admin-primary" type="button" onClick={() => setDecision('accepter')}>Accepter</button>
                <button className="k-admin-button" type="button" onClick={() => setDecision('refuser')}>Refuser</button>
              </div>
            )
          )}
        </>
      )}
    </dialog>
  );
}

export default function DemandesPremiumPage() {
  const [filtres, setFiltres] = useState(aucunFiltre);
  const [liste, setListe] = useState<DemandePremiumAdmin[]>();
  const [stats, setStats] = useState<{ total: number; attente: number }>();
  const [id, setId] = useState<number | string>();
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');
  const [feedback, setFeedback] = useState('');
  const [tentative, setTentative] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setChargement(true);
    setErreur('');
    const toutes = listerDemandesPremium(aucunFiltre, controller.signal);
    const resultats = filtres.statut_demande || filtres.statut_paiement
      ? listerDemandesPremium(filtres, controller.signal)
      : toutes;
    Promise.all([toutes, resultats]).then(([global, lignes]) => {
      if (controller.signal.aborted) return;
      setStats({ total: global.length, attente: global.filter(item => item.statut_demande === 'en_attente').length });
      setListe(lignes);
    }).catch(cause => {
      if (!controller.signal.aborted) setErreur(message(cause));
    }).finally(() => {
      if (!controller.signal.aborted) setChargement(false);
    });
    return () => controller.abort();
  }, [filtres, tentative]);

  return (
    <div className="k-premium-requests">
      <header className="k-admin-heading"><h1>Demandes Premium</h1><p>Consultez les forfaits et traitez les demandes des partenaires.</p></header>
      <div className="k-admin-stats k-premium-requests__stats">
        <div className="k-admin-panel k-premium-stat k-premium-stat--blue">
          <i><FileText size={20} aria-hidden="true" /></i>
          <div><strong>{stats?.total ?? '—'}</strong><span>Total demandes</span></div>
          <TrendingUp className="k-premium-stat__trend" size={38} aria-hidden="true" />
        </div>
        <div className="k-admin-panel k-premium-stat k-premium-stat--orange">
          <i><Hourglass size={20} aria-hidden="true" /></i>
          <div><strong>{stats?.attente ?? '—'}</strong><span>En attente</span></div>
          <TrendingUp className="k-premium-stat__trend" size={38} aria-hidden="true" />
        </div>
        <div className="k-admin-panel k-premium-stat k-premium-stat--green">
          <i><CheckCircle2 size={20} aria-hidden="true" /></i>
          <div><strong>{stats ? stats.total - stats.attente : '—'}</strong><span>Traitées</span></div>
          <TrendingUp className="k-premium-stat__trend" size={38} aria-hidden="true" />
        </div>
      </div>
      <section className="k-admin-panel k-premium-requests__filters">
        <h2><Filter size={19} aria-hidden="true" /> Filtres</h2>
        <div className="k-admin-filters">
          <label>Statut de la demande
            <select value={filtres.statut_demande}
              onChange={event => setFiltres({ ...filtres, statut_demande: event.currentTarget.value })}>
              <option value="">Toutes</option>
              <option value="en_attente">En attente</option>
              <option value="acceptee">Acceptées</option>
              <option value="refusee">Refusées</option>
            </select>
          </label>
          <label>Statut du paiement
            <select value={filtres.statut_paiement}
              onChange={event => setFiltres({ ...filtres, statut_paiement: event.currentTarget.value })}>
              <option value="">Tous</option>
              {Object.entries(paiements).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      </section>
      {feedback && <p className="k-admin-feedback" role="status">{feedback}</p>}
      <section className="k-admin-panel k-premium-requests__list" aria-busy={chargement}>
        <div className="k-admin-panel-head">
          <h2><List size={19} aria-hidden="true" /> Liste des demandes</h2>
          {!chargement && !erreur && <span>{liste?.length ?? 0} résultat(s)</span>}
        </div>
        {chargement ? <p role="status">Chargement des demandes…</p> : erreur ? (
          <>
            <p role="alert" className="k-admin-error">{erreur}</p>
            <div className="k-admin-actions">
              <button className="k-admin-button" onClick={() => setTentative(n => n + 1)}>Réessayer</button>
              {!getSessionToken() && <Link className="k-admin-button" to="/connexion">Se connecter</Link>}
            </div>
          </>
        ) : liste?.length ? (
          <ul className="k-admin-list">
            {liste.map(item => (
              <li className="k-premium-request" key={item.id}>
                <div className="k-premium-request__image" aria-label={`Image de ${item.annonce}`}>
                  <ImageIcon size={22} aria-hidden="true" />
                  {item.annonceImage && <img src={item.annonceImage} alt={item.annonce} loading="lazy"
                    onError={event => { event.currentTarget.hidden = true; }} />}
                </div>
                <div className="k-premium-request__content">
                  <h3>{item.reference}</h3>
                  <p>{item.annonce} · {item.partenaire}</p>
                  <p>{duree(item.duree)} · {item.montant == null ? '—' : argent.format(item.montant)}</p>
                  <div className="k-admin-badges">
                    <Statut value={item.statut_demande} labels={demandes} />
                    <span>Paiement <Statut value={item.statut_paiement} labels={paiements} /></span>
                  </div>
                </div>
                <button className="k-admin-button" onClick={() => setId(item.id)}
                  aria-label={`Détails de ${item.reference}`}>Détails →</button>
              </li>
            ))}
          </ul>
        ) : <p>Aucune demande pour ces filtres.</p>}
      </section>
      {id != null && <Detail key={id} id={id} fermer={() => setId(undefined)}
        actualiser={resultat => { setFeedback(resultat); setId(undefined); setTentative(n => n + 1); }} />}
    </div>
  );
}
