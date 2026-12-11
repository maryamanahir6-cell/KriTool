import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Heart,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  UserRound,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { AnnonceRecherche } from '../../features/annonces/annonces.types';
import CarteAnnonceDetail from '../../features/catalogue/CarteAnnonceDetail';
import {
  ETAT_LABELS,
  formatDateFR,
  formatPrixMAD,
  resolveAnnoncePhoto,
  resolveFallbackAsset,
  trouverAnnonceParId,
} from '../../features/catalogue/useRechercheAnnonces';
import './FicheObjetPage.css';

const apiBase = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

type ReservationConfirmee = {
  date_debut: string;
  date_fin: string;
  quantite: number;
};

type DisponibilitesAnnonce = {
  quantite_totale: number;
  reservations: ReservationConfirmee[];
};

function estDisponibiliteAnnonce(value: unknown): value is DisponibilitesAnnonce {
  if (!value || typeof value !== 'object') return false;
  const data = value as Record<string, unknown>;
  return typeof data.quantite_totale === 'number'
    && Number.isSafeInteger(data.quantite_totale)
    && data.quantite_totale >= 0
    && Array.isArray(data.reservations)
    && data.reservations.every((reservation) => {
      if (!reservation || typeof reservation !== 'object') return false;
      const item = reservation as Record<string, unknown>;
      return typeof item.date_debut === 'string'
        && typeof item.date_fin === 'string'
        && typeof item.quantite === 'number'
        && Number.isSafeInteger(item.quantite)
        && item.quantite >= 0;
    });
}

async function envoyerReservation(payload: Record<string, unknown>) {
  const token = localStorage.getItem('token');
  const response = await fetch(`${apiBase}/reservations`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || `La demande n'a pas pu être envoyée (HTTP ${response.status}).`);
  return result;
}

async function creerAlerte(annonceId: number) {
  const token = localStorage.getItem('token');
  const response = await fetch(`${apiBase}/alertes-disponibilites`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ annonce_id: annonceId }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || `Impossible d'activer l'alerte (HTTP ${response.status}).`);
  return result;
}

function CalendrierLectureSeule({
  debut,
  fin,
  stock,
  reservations,
  chargement,
  erreur,
}: {
  debut: string;
  fin: string;
  stock: number;
  reservations: ReservationConfirmee[];
  chargement: boolean;
  erreur: string;
}) {
  const [mois, setMois] = useState(() => new Date(`${debut.slice(0, 7)}-01T12:00:00`));
  const premierJour = new Date(mois.getFullYear(), mois.getMonth(), 1).getDay();
  const decalage = premierJour === 0 ? 6 : premierJour - 1;
  const jours = new Date(mois.getFullYear(), mois.getMonth() + 1, 0).getDate();
  const debutDate = debut.slice(0, 10);
  const finDate = fin.slice(0, 10);
  const aujourdHui = todayIso();
  return <section className="kt-calendar" aria-labelledby="availability-title">
    <div className="kt-calendar__head"><div><span className="kt-eyebrow">Disponibilité</span><h2 id="availability-title">Voir le calendrier</h2></div><div className="kt-calendar__nav"><button type="button" aria-label="Mois précédent" onClick={() => setMois(new Date(mois.getFullYear(), mois.getMonth() - 1, 1))}><ChevronLeft size={16} /></button><strong>{new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(mois)}</strong><button type="button" aria-label="Mois suivant" onClick={() => setMois(new Date(mois.getFullYear(), mois.getMonth() + 1, 1))}><ChevronRight size={16} /></button></div></div>
    <div className="kt-calendar__weekdays">{['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((day) => <span key={day}>{day}</span>)}</div>
    <div className="kt-calendar__days">{Array.from({ length: decalage + jours }, (_, index) => { const day = index - decalage + 1; if (day < 1) return <span key={index} />; const iso = `${mois.getFullYear()}-${String(mois.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`; const dansPeriode = iso >= debutDate && iso <= finDate && iso >= aujourdHui; const quantiteReservee = reservations.reduce((total, reservation) => total + (iso >= reservation.date_debut.slice(0, 10) && iso <= reservation.date_fin.slice(0, 10) ? reservation.quantite : 0), 0); const disponible = !chargement && !erreur && dansPeriode && quantiteReservee < stock; const complet = !chargement && !erreur && dansPeriode && !disponible; return <span key={iso} className={disponible ? 'is-available' : complet ? 'is-unavailable' : ''}>{day}</span>; })}</div>
    {chargement
      ? <p className="kt-calendar__legend" role="status">Chargement des disponibilités…</p>
      : erreur
        ? <p className="kt-calendar__legend" role="alert">{erreur}</p>
        : <p className="kt-calendar__legend"><i /> Disponible <i className="is-unavailable" /> Complet · du {formatDateFR(debut)} au {formatDateFR(fin)}</p>}
  </section>;
}

function todayIso() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export default function FicheObjetPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const stateAnnonce = (location.state as { annonce?: AnnonceRecherche } | null)?.annonce ?? null;
  const numericId = Number(id);
  const matchingState =
    stateAnnonce && Number.isFinite(numericId) && Number(stateAnnonce.annonce_id) === numericId
      ? stateAnnonce
      : null;

  const [annonce, setAnnonce] = useState<AnnonceRecherche | null>(matchingState);
  const [statut, setStatut] = useState<'chargement' | 'succes' | 'erreur' | 'introuvable'>(
    matchingState ? 'succes' : 'chargement',
  );
  const [erreur, setErreur] = useState('');

  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [quantite, setQuantite] = useState(1);
  const [modeRecuperation, setModeRecuperation] = useState<'main' | 'livraison'>('main');
  const [modeRetour, setModeRetour] = useState<'main' | 'livraison'>('main');
  const [modePaiement, setModePaiement] = useState<'main' | 'en_ligne'>('main');
  const [envoi, setEnvoi] = useState(false);
  const [retour, setRetour] = useState('');
  const [alerteActivee, setAlerteActivee] = useState(false);
  const [preuveAcceptee, setPreuveAcceptee] = useState(false);
  const [photoActive, setPhotoActive] = useState(0);
  const [propositions, setPropositions] = useState<AnnonceRecherche[]>([]);
  const [disponibilites, setDisponibilites] = useState<DisponibilitesAnnonce | null>(null);
  const [etatDisponibilites, setEtatDisponibilites] = useState<'chargement' | 'succes' | 'erreur'>('chargement');
  const [erreurDisponibilites, setErreurDisponibilites] = useState('');

  useEffect(() => {
    if (matchingState) {
      setAnnonce(matchingState);
      setStatut('succes');
      return undefined;
    }

    if (!Number.isInteger(numericId) || numericId <= 0) {
      setAnnonce(null);
      setStatut('introuvable');
      return undefined;
    }

    const controller = new AbortController();
    setStatut('chargement');
    setErreur('');

    trouverAnnonceParId(numericId, controller.signal)
      .then((found) => {
        if (controller.signal.aborted) return;
        if (!found) {
          setAnnonce(null);
          setStatut('introuvable');
          return;
        }
        setAnnonce(found);
        setStatut('succes');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setStatut('erreur');
        setErreur(
          error instanceof Error ? error.message : 'Impossible de charger la fiche objet.',
        );
      });

    return () => controller.abort();
  }, [numericId, matchingState]);

  useEffect(() => {
    if (!annonce) return undefined;
    const controller = new AbortController();
    setEtatDisponibilites('chargement');
    setErreurDisponibilites('');

    fetch(`${apiBase}/recherche/${annonce.annonce_id}/disponibilites`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (response) => {
        const result: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(`Impossible de charger les disponibilités (HTTP ${response.status}).`);
        }
        if (!estDisponibiliteAnnonce(result)) {
          throw new Error('La réponse des disponibilités est invalide.');
        }
        return result;
      })
      .then((result) => {
        if (controller.signal.aborted) return;
        setDisponibilites(result);
        setEtatDisponibilites('succes');
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setEtatDisponibilites('erreur');
        setErreurDisponibilites(
          cause instanceof Error ? cause.message : 'Impossible de charger les disponibilités.',
        );
      });

    return () => controller.abort();
  }, [annonce?.annonce_id]);

  useEffect(() => {
    if (!annonce) return undefined;
    const controller = new AbortController();
    const options = { headers: { Accept: 'application/json' }, signal: controller.signal };
    Promise.all([
      fetch(`${apiBase}/recherche?categorie_id=${annonce.categorie_id}&par_page=8&tri=recent`, options).then((response) => response.json()),
      fetch(`${apiBase}/recherche?ville=${encodeURIComponent(annonce.ville)}&par_page=8&tri=recent`, options).then((response) => response.json()),
    ])
      .then(([categoryResult, cityResult]) => {
        const merged = [...(categoryResult.data ?? []), ...(cityResult.data ?? [])]
          .filter((item: AnnonceRecherche) => item.annonce_id !== annonce.annonce_id)
          .filter((item: AnnonceRecherche, index: number, list: AnnonceRecherche[]) => list.findIndex((candidate) => candidate.annonce_id === item.annonce_id) === index);
        setPropositions(merged.slice(0, 3));
      })
      .catch(() => { if (!controller.signal.aborted) setPropositions([]); });
    return () => controller.abort();
  }, [annonce]);

  const minDate = useMemo(() => {
    const today = todayIso();
    if (!annonce?.date_dispo_debut) return today;
    const dispoStart = annonce.date_dispo_debut.slice(0, 10);
    return dispoStart > today ? dispoStart : today;
  }, [annonce?.date_dispo_debut]);

  const maxDate = annonce?.date_dispo_fin ? annonce.date_dispo_fin.slice(0, 10) : undefined;

  const nbJours = useMemo(() => {
    if (!dateDebut || !dateFin || dateFin < dateDebut) return 0;
    return Math.round((Date.parse(dateFin) - Date.parse(dateDebut)) / 86_400_000) + 1;
  }, [dateDebut, dateFin]);

  if (statut === 'chargement') {
    return (
      <section className="kt-fiche kt-fiche--state" aria-busy="true">
        <p role="status">Chargement de la fiche objet…</p>
      </section>
    );
  }

  if (statut === 'erreur') {
    return (
      <section className="kt-fiche kt-fiche--state">
        <h1>Erreur de chargement</h1>
        <p role="alert">{erreur}</p>
        <Link className="kt-fiche-back-btn" to="/explorer">
          <ArrowLeft size={17} aria-hidden="true" /> Retour à la recherche
        </Link>
      </section>
    );
  }

  if (statut === 'introuvable' || !annonce) {
    return (
      <section className="kt-fiche kt-fiche--state">
        <h1>Objet introuvable</h1>
        <p>Cette annonce n’est plus disponible ou n’existe pas.</p>
        <Link className="kt-fiche-back-btn" to="/explorer">
          <ArrowLeft size={17} aria-hidden="true" /> Retour à l’explorateur
        </Link>
      </section>
    );
  }

  const isPremium = Boolean(Number(annonce.premium));
  const livraisonPossible = true;
  const fraisLivraison = 25;
  const libelleLivraison = fraisLivraison > 0
    ? `+${formatPrixMAD(fraisLivraison)}`
    : 'prix à confirmer';
  const prixJour = Number(annonce.prix_par_jour) || 0;
  const caution = Number(annonce.caution) || 0;
  const note = annonce.note_moyenne != null ? Number(annonce.note_moyenne) : null;
  const noteEtoiles = note === null || !Number.isFinite(note) ? 0 : Math.max(0, Math.min(5, Math.floor(note)));
  const noteTone = note === null ? 'empty' : note < 2.5 ? 'yellow' : 'green';
  const etatLabel = ETAT_LABELS[annonce.etat ?? ''] ?? annonce.etat;
  const marqueModele = [annonce.marque, annonce.modele].filter(Boolean).join(' ');
  const totalLocation = nbJours * prixJour;
  const totalLivraison = livraisonPossible
    ? (modeRecuperation === 'livraison' ? fraisLivraison : 0) + (modeRetour === 'livraison' ? fraisLivraison : 0)
    : 0;
  const totalEstime = totalLocation * quantite + totalLivraison;
  const photos = [annonce.photo, ...(annonce.photos ?? [])].filter((photo, index, list): photo is string => Boolean(photo) && list.indexOf(photo) === index);
  const imageSrc = resolveAnnoncePhoto(photos[photoActive] ?? null, annonce.categorie);
  const disponible = Number(annonce.quantite ?? 0) > 0;

  const ouvrirConnexion = () => {
    navigate('/connexion', { state: { authBackground: location } });
  };

  const reserver = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!localStorage.getItem('token')) {
      ouvrirConnexion();
      return;
    }

    setRetour('');
    setEnvoi(true);
    try {
      await envoyerReservation({ annonce_id: annonce.annonce_id, quantite, date_debut: dateDebut, date_fin: dateFin, mode_recuperation: modeRecuperation, mode_retour: modeRetour, mode_paiement: modePaiement });
      setRetour('Votre demande a bien été envoyée au partenaire.');
    } catch (error) {
      setRetour(error instanceof Error ? error.message : "Impossible d'envoyer la demande.");
    } finally { setEnvoi(false); }
  };

  const notifier = async () => {
    try { await creerAlerte(annonce.annonce_id); setAlerteActivee(true); setRetour('Vous serez prévenu dès que cet objet sera disponible.'); }
    catch (error) { setRetour(error instanceof Error ? error.message : "Impossible d'activer l'alerte."); }
  };

  const ouvrirCarteObjet = () => {
    const params = new URLSearchParams({
      q: annonce.nom,
      ville: annonce.ville,
      categorie_id: String(annonce.categorie_id),
      prix_max: String(prixJour),
    });
    navigate(`/explorer?${params.toString()}`, { state: { focusAnnonceId: annonce.annonce_id, focusAnnonce: annonce } });
  };

  return (
    <div className="kt-fiche">
      <div className="kt-fiche__topbar">
        <button
          type="button"
          className="kt-fiche-back-link"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate('/explorer');
          }}
        >
          <ArrowLeft size={17} aria-hidden="true" /> Retour aux résultats
        </button>
        <Link to="/explorer" className="kt-fiche-catalog-link">
          Explorer tout le catalogue
        </Link>
      </div>

      <div className="kt-fiche__grid">
        <div className="kt-fiche__visual">
          <div className="kt-fiche__image-wrap">
            <img
              src={imageSrc}
              alt={annonce.nom}
              onError={(event) => {
                const target = event.currentTarget;
                if (target.dataset.fallbackApplied === '1') return;
                target.dataset.fallbackApplied = '1';
                target.src = resolveFallbackAsset(annonce.categorie);
              }}
            />
            {isPremium && (
              <span className="kt-fiche__badge-premium">
                <Sparkles size={13} aria-hidden="true" /> Annonce Premium
              </span>
            )}
            {note !== null && Number.isFinite(note) && (
              <span className="kt-fiche__badge-rating">
                <Star size={14} aria-hidden="true" /> {note.toFixed(1)} / 5
              </span>
            )}
          </div>
          {photos.length > 1 && <div className="kt-gallery-thumbs" aria-label="Galerie photos">
            {photos.map((photo, index) => <button type="button" key={photo} className={index === photoActive ? 'is-active' : ''} onClick={() => setPhotoActive(index)}><img src={resolveAnnoncePhoto(photo, annonce.categorie)} alt={`${annonce.nom}, vue ${index + 1}`} /></button>)}
          </div>}

          <button type="button" className="kt-map-button" onClick={ouvrirCarteObjet}><MapPin size={16} /> Voir dans la map</button>

          <section className="kt-equipment-card" aria-labelledby="equipment-title">
            <div className="kt-fiche__description"><span className="kt-eyebrow">Fiche équipement</span><h2 id="equipment-title">À propos de l’objet</h2><p>{annonce.description || 'Un équipement fiable, proposé par un partenaire de la communauté.'}</p></div>
            <dl className="kt-fiche__facts"><div><dt><MapPin size={16} aria-hidden="true" /> Ville</dt><dd>{annonce.ville}</dd></div><div><dt>Marque / modèle</dt><dd>{marqueModele || '—'}</dd></div><div><dt>État</dt><dd>{etatLabel || '—'}</dd></div><div><dt>Stock disponible</dt><dd>{annonce.quantite ?? 0} exemplaire(s)</dd></div></dl>
          </section>
          <section className="kt-partner-card" aria-labelledby="partner-title"><div className="kt-partner-card__avatar"><UserRound size={20} /></div><div><span className="kt-eyebrow">Partenaire</span><h2 id="partner-title">{annonce.partenaire || 'Partenaire Kritool'}</h2><p>Partenaire vérifié · équipement entretenu</p></div><div className={`kt-partner-rating kt-partner-rating--${noteTone}`} aria-label={note !== null ? `Note ${note.toFixed(1)} sur 5` : 'Aucune note'}>{Array.from({ length: 5 }, (_, index) => <Star key={index} size={16} fill={index < noteEtoiles ? 'currentColor' : 'none'} />)}</div></section>
        </div>

        <div className="kt-fiche__info">
          <div className="kt-fiche__object-head">
            <div className="kt-fiche__tags"><span className="kt-fiche__tag">{annonce.categorie}</span>{etatLabel && <span className="kt-fiche__tag kt-fiche__tag--etat">{etatLabel}</span>}</div>
            <h1>{annonce.nom}</h1>
            {marqueModele && <p className="kt-fiche__brand">{marqueModele}</p>}
            <div className="kt-fiche__price-box"><div><span className="kt-fiche__price-value">{formatPrixMAD(prixJour)}</span><span className="kt-fiche__price-unit"> / jour</span></div><span className="kt-fiche__caution"><ShieldCheck size={16} aria-hidden="true" /> Caution : {formatPrixMAD(caution)}</span></div>
          </div>
          <CalendrierLectureSeule
            debut={annonce.date_dispo_debut}
            fin={annonce.date_dispo_fin}
            stock={disponibilites?.quantite_totale ?? 0}
            reservations={disponibilites?.reservations ?? []}
            chargement={etatDisponibilites === 'chargement'}
            erreur={etatDisponibilites === 'erreur' ? erreurDisponibilites : ''}
          />
        </div>

          <section className="kt-fiche__estimator" aria-labelledby="estimator-title">
            <div><span className="kt-eyebrow">Réservation</span><h2 id="estimator-title">Réserver cet objet</h2></div>
            {!disponible && <div className="kt-unavailable"><Clock3 size={18} /><span>Cet objet n’est pas disponible pour le moment.</span><button type="button" onClick={notifier} disabled={alerteActivee}><Heart size={16} /> {alerteActivee ? 'Alerte activée' : 'Me notifier'}</button></div>}
            <form onSubmit={reserver}>
            <div className="kt-reservation-top">
              <div className="kt-fiche__dates">
              <label>
                <span>Date de début</span>
                <input
                  type="date"
                  min={minDate}
                  max={maxDate}
                  value={dateDebut}
                  onChange={(event) => {
                    const nextStart = event.target.value;
                    setDateDebut(nextStart);
                    if (dateFin && dateFin < nextStart) setDateFin('');
                  }}
                />
              </label>
              <label>
                <span>Date de fin</span>
                <input
                  type="date"
                  min={dateDebut || minDate}
                  max={maxDate}
                  value={dateFin}
                  onChange={(event) => setDateFin(event.target.value)}
                />
              </label>
              </div>
              <label className="kt-fiche__quantity"><span>Quantité (max : {annonce.quantite ?? 0} exemplaires)</span><input type="number" min="1" max={Number(annonce.quantite) || 1} value={quantite} onChange={(event) => setQuantite(Math.max(1, Number(event.target.value) || 1))} /></label>
            </div>

            <div className="kt-recovery-grid">
              <label><span>Récupération</span><select value={modeRecuperation} onChange={(event) => setModeRecuperation(event.target.value as 'main' | 'livraison')}><option value="main">Par main propre (0 MAD)</option><option value="livraison">Par livraison ({libelleLivraison})</option></select></label>
              <label><span>Retour</span><select value={modeRetour} onChange={(event) => setModeRetour(event.target.value as 'main' | 'livraison')}><option value="main">Par main propre (0 MAD)</option><option value="livraison">Par livraison ({libelleLivraison})</option></select></label>
            </div>

            <label className="kt-payment-choice"><span>Mode de paiement</span><select value={modePaiement} onChange={(event) => setModePaiement(event.target.value as 'main' | 'en_ligne')}><option value="main">Paiement en main propre</option><option value="en_ligne">Paiement en ligne</option></select></label>

            <div className="kt-fiche__summary" aria-live="polite">
              <div>
                <span>Durée</span>
                <strong>{nbJours > 0 ? `${nbJours} jour${nbJours > 1 ? 's' : ''}` : '—'}</strong>
              </div>
              <div>
                <span>Location{quantite > 1 ? ` × ${quantite}` : ''} + livraison</span>
                <strong>{nbJours > 0 ? formatPrixMAD(totalEstime) : '—'}</strong>
              </div>
              <div>
                <span>Caution à prévoir</span>
                <strong>{formatPrixMAD(caution)}</strong>
              </div>
              <div className="kt-fiche__summary-total"><span>Total à prévoir</span><strong>{nbJours > 0 ? formatPrixMAD(totalEstime + caution) : '—'}</strong></div>
            </div>

            <label className="kt-fiche__notice kt-fiche__proof"><input type="checkbox" required checked={preuveAcceptee} onChange={(event) => setPreuveAcceptee(event.target.checked)} /> <span>J’enregistre l’état de l’objet avant et après utilisation comme preuve.</span></label>

            <div className="kt-fiche__cta-row">
              <button
                type="submit"
                className="kt-fiche__cta-primary"
                disabled={!disponible || envoi}
                onClick={(event) => {
                  if (!localStorage.getItem('token')) {
                    event.preventDefault();
                    ouvrirConnexion();
                  }
                }}
              >
                <CheckCircle2 size={18} aria-hidden="true" /> {envoi ? 'Envoi…' : 'Envoyer la demande'}
              </button>
              <Link to="/explorer" className="kt-fiche__cta-secondary">
                Voir d’autres outils
              </Link>
            </div>
            </form>
            {retour && <p className="kt-fiche__feedback" role="status">{retour}</p>}
          </section>
      </div>
      <section className="kt-proposals" aria-labelledby="proposals-title"><div className="kt-proposals__head"><div><span className="kt-eyebrow">Vous pourriez aussi aimer</span><h2 id="proposals-title">Propositions à louer</h2></div><Link to={`/explorer?categorie_id=${annonce.categorie_id}`}>Voir la catégorie <ChevronRight size={16} /></Link></div>{propositions.length > 0 ? <div className="kt-proposals__grid">{propositions.map((item) => <CarteAnnonceDetail annonce={item} key={item.annonce_id} />)}</div> : <p>Découvrez d’autres outils similaires dans la même catégorie.</p>}</section>
    </div>
  );
}
