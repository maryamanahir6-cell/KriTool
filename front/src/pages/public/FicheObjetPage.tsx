import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  UserRound,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { AnnonceRecherche } from '../../features/annonces/annonces.types';
import CarteAnnoncesLeaflet from '../../features/catalogue/CarteAnnoncesLeaflet';
import {
  ETAT_LABELS,
  formatDateFR,
  formatPrixMAD,
  resolveAnnoncePhoto,
  resolveFallbackAsset,
  trouverAnnonceParId,
} from '../../features/catalogue/useRechercheAnnonces';
import './FicheObjetPage.css';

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
  const [avecLivraison, setAvecLivraison] = useState(false);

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
  const livraisonPossible = Boolean(Number(annonce.livraison_possible));
  const fraisLivraison = Number(annonce.frais_livraison) || 0;
  const prixJour = Number(annonce.prix_par_jour) || 0;
  const caution = Number(annonce.caution) || 0;
  const note = annonce.note_moyenne != null ? Number(annonce.note_moyenne) : null;
  const etatLabel = ETAT_LABELS[annonce.etat ?? ''] ?? annonce.etat;
  const marqueModele = [annonce.marque, annonce.modele].filter(Boolean).join(' ');
  const totalLocation = nbJours * prixJour;
  const totalLivraison = livraisonPossible && avecLivraison ? fraisLivraison : 0;
  const totalEstime = totalLocation + totalLivraison;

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
              src={resolveAnnoncePhoto(annonce.photo, annonce.categorie)}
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

          <section className="kt-fiche__map-section" aria-labelledby="fiche-map-title">
            <h2 id="fiche-map-title">Localisation de l’objet</h2>
            <CarteAnnoncesLeaflet
              annonces={[annonce]}
              hoveredAnnonceId={annonce.annonce_id}
              showPopupAction={false}
            />
          </section>
        </div>

        <div className="kt-fiche__info">
          <div className="kt-fiche__tags">
            <span className="kt-fiche__tag">{annonce.categorie}</span>
            {etatLabel && <span className="kt-fiche__tag kt-fiche__tag--etat">{etatLabel}</span>}
          </div>

          <h1>{annonce.nom}</h1>
          {marqueModele && <p className="kt-fiche__brand">{marqueModele}</p>}

          <div className="kt-fiche__price-box">
            <div>
              <span className="kt-fiche__price-value">{formatPrixMAD(prixJour)}</span>
              <span className="kt-fiche__price-unit"> / jour</span>
            </div>
            <span className="kt-fiche__caution">
              <ShieldCheck size={16} aria-hidden="true" /> Caution : {formatPrixMAD(caution)}
            </span>
          </div>

          <dl className="kt-fiche__facts">
            <div>
              <dt>
                <MapPin size={16} aria-hidden="true" /> Ville
              </dt>
              <dd>{annonce.ville}</dd>
            </div>
            <div>
              <dt>
                <UserRound size={16} aria-hidden="true" /> Partenaire
              </dt>
              <dd>{annonce.partenaire}</dd>
            </div>
            <div>
              <dt>
                <CalendarDays size={16} aria-hidden="true" /> Disponibilité
              </dt>
              <dd>
                Du {formatDateFR(annonce.date_dispo_debut)} au {formatDateFR(annonce.date_dispo_fin)}
              </dd>
            </div>
            <div>
              <dt>
                <Truck size={16} aria-hidden="true" /> Livraison
              </dt>
              <dd>
                {livraisonPossible
                  ? `Possible (+${formatPrixMAD(fraisLivraison)} par trajet)`
                  : 'Retrait sur place uniquement'}
              </dd>
            </div>
          </dl>

          <section className="kt-fiche__estimator" aria-labelledby="estimator-title">
            <h2 id="estimator-title">Estimer ma location</h2>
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

            {livraisonPossible && (
              <label className="kt-fiche__delivery-check">
                <input
                  type="checkbox"
                  checked={avecLivraison}
                  onChange={(event) => setAvecLivraison(event.target.checked)}
                />
                <span>Ajouter la livraison ({formatPrixMAD(fraisLivraison)})</span>
              </label>
            )}

            <div className="kt-fiche__summary" aria-live="polite">
              <div>
                <span>Durée</span>
                <strong>{nbJours > 0 ? `${nbJours} jour${nbJours > 1 ? 's' : ''}` : '—'}</strong>
              </div>
              <div>
                <span>Location + livraison</span>
                <strong>{nbJours > 0 ? formatPrixMAD(totalEstime) : '—'}</strong>
              </div>
              <div>
                <span>Caution à prévoir</span>
                <strong>{formatPrixMAD(caution)}</strong>
              </div>
            </div>

            <div className="kt-fiche__cta-row">
              <Link
                to="/connexion"
                state={{ authBackground: location }}
                className="kt-fiche__cta-primary"
              >
                <CheckCircle2 size={18} aria-hidden="true" /> Se connecter pour réserver
              </Link>
              <Link to="/explorer" className="kt-fiche__cta-secondary">
                Voir d’autres outils
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
