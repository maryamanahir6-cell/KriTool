import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import GaleriePhotos from "../../../components/common/GaleriePhotos";
import {
  ArrowLeft,
  Bell,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  UserRound,
  X,
} from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import type { AnnonceRecherche } from "../../annonces/annonces.types";
import { fetchProfile } from "../../auth/api/profileApi";
import {
  clearSessionToken,
  getSessionToken,
  subscribeToSessionToken,
} from "../../auth/sessionToken";
import CarteAnnonceDetail from "../../catalogue/CarteAnnonceDetail";
import {
  ETAT_LABELS,
  formatDateFR,
  formatPrixMAD,
  resolveAnnoncePhoto,
  resolveFallbackAsset,
  trouverAnnonceParId,
} from "../../catalogue/useRechercheAnnonces";
import { useDefilementPhotos } from "../../catalogue/useDefilementPhotos";
import {
  activerAbonnementObjet,
  desactiverAbonnementObjet,
  verifierAbonnementObjet,
} from "../../notifications/abonnements.api";
import {
  chargerProfilPublicPartenaire,
  modifierAbonnementPartenaire,
  type ProfilPublicPartenaire,
} from "../../partenaires/profilPublicPartenaire.api";
import "./FicheObjetPage.css";

const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
  /\/+$/,
  "",
);

async function envoyerReservation(token: string, payload: Record<string, unknown>) {
  const response = await fetch(`${apiBase}/reservations`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      result?.message ||
        `La demande n'a pas pu être envoyée (HTTP ${response.status}).`,
    );
  return result;
}

function FenetreProfilPartenaire({
  partenaireId,
  onRequireLogin,
  onClose,
}: {
  partenaireId: number;
  onRequireLogin: () => void;
  onClose: () => void;
}) {
  const fenetre = useRef<HTMLDialogElement>(null);
  const [profil, setProfil] = useState<ProfilPublicPartenaire | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [erreurAbonnement, setErreurAbonnement] = useState("");
  const [abonnementActif, setAbonnementActif] = useState(false);
  const [enCoursAbonnement, setEnCoursAbonnement] = useState(false);
  const [tentativeProfil, setTentativeProfil] = useState(0);

  const notePartenaire = profil?.note_moyenne ?? null;
  const noteEtoiles =
    notePartenaire === null
      ? 0
      : Math.max(0, Math.min(5, Math.floor(notePartenaire)));

  useEffect(() => {
    const element = fenetre.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setChargement(true);
    setErreur("");
    setProfil(null);

    chargerProfilPublicPartenaire(partenaireId, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setProfil(result);
        setAbonnementActif(result.abonne);
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setErreur(
          cause instanceof Error
            ? cause.message
            : "Impossible de charger le profil partenaire.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setChargement(false);
      });

    return () => controller.abort();
  }, [partenaireId, tentativeProfil]);

  const basculerAbonnement = async () => {
    if (!getSessionToken()) {
      onRequireLogin();
      return;
    }

    setEnCoursAbonnement(true);
    setErreurAbonnement("");
    try {
      await modifierAbonnementPartenaire(partenaireId, abonnementActif);
      setAbonnementActif(!abonnementActif);
    } catch (cause) {
      setErreurAbonnement(
        cause instanceof Error
          ? cause.message
          : "Impossible de modifier l’abonnement.",
      );
    } finally {
      setEnCoursAbonnement(false);
    }
  };

  return (
    <dialog
      ref={fenetre}
      className="kt-partner-dialog"
      aria-labelledby="partner-dialog-title"
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="kt-partner-dialog__content">
        <button
          type="button"
          className="kt-partner-dialog__close"
          onClick={onClose}
          aria-label="Fermer le profil"
        >
          <X size={19} aria-hidden="true" />
        </button>
        <div className="kt-partner-dialog__identity">
          <div className="kt-partner-dialog__avatar">
            <UserRound size={30} aria-hidden="true" />
          </div>
          <div className="kt-partner-dialog__details">
            <span className="kt-eyebrow">Profil partenaire</span>
            <div className="kt-partner-dialog__name-row">
              <h2 id="partner-dialog-title">
                {profil?.nom_affiche ||
                  (chargement ? "Chargement du profil…" : "Profil partenaire")}
              </h2>
              <div className="kt-partner-dialog__summary">
                {notePartenaire !== null && (
                  <div
                    className="kt-partner-dialog__stars"
                    aria-label={`Note ${notePartenaire.toFixed(1)} sur 5`}
                  >
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star
                        key={index}
                        size={18}
                        fill={index < noteEtoiles ? "currentColor" : "none"}
                      />
                    ))}
                  </div>
                )}
                <strong>
                  {notePartenaire !== null
                    ? `${notePartenaire.toFixed(1)} / 5`
                    : "Aucune note"}
                </strong>
              </div>
            </div>
            <p>{profil?.ville || "Ville non renseignée"}</p>
          </div>
        </div>
        <button
          type="button"
          className={`kt-partner-dialog__subscribe${abonnementActif ? " is-active" : ""}`}
          onClick={basculerAbonnement}
          disabled={enCoursAbonnement || chargement || Boolean(erreur)}
        >
          {abonnementActif ? (
            <BellRing size={17} aria-hidden="true" />
          ) : (
            <Bell size={17} aria-hidden="true" />
          )}
          {enCoursAbonnement
            ? "Mise à jour…"
            : abonnementActif
              ? "Abonné"
              : "S’abonner"}
        </button>
        {chargement && <p role="status">Chargement du profil…</p>}
        {erreur && <p role="alert">{erreur}</p>}
        {erreurAbonnement && <p role="alert">{erreurAbonnement}</p>}
        <section
          className="kt-partner-dialog__reviews"
          aria-labelledby="partner-reviews-title"
        >
          <h3 id="partner-reviews-title">Avis des clients</h3>
          {erreur && (
            <div className="kt-partner-dialog__empty" role="alert">
              <p>{erreur}</p>
              <button
                type="button"
                onClick={() => setTentativeProfil((value) => value + 1)}
              >
                Réessayer
              </button>
            </div>
          )}
          {profil?.avis.length ? (
            profil.avis.map((commentaire, index) => {
              const noteEtoiles = Math.max(
                0,
                Math.min(5, Math.floor(commentaire.note)),
              );
              return (
                <article
                  key={`${commentaire.auteur || "client"}-${commentaire.date_publication ?? ""}-${index}`}
                  className="kt-partner-dialog__review"
                >
                  <div>
                    <strong>{commentaire.auteur || "Client"}</strong>
                    <p>{commentaire.commentaire}</p>
                  </div>
                  <div
                    className="kt-partner-dialog__review-stars"
                    aria-label={`Note ${commentaire.note} sur 5`}
                  >
                    {Array.from({ length: 5 }, (_, starIndex) => (
                      <Star
                        key={starIndex}
                        size={15}
                        fill={starIndex < noteEtoiles ? "currentColor" : "none"}
                      />
                    ))}
                  </div>
                </article>
              );
            })
          ) : profil && profil.avis.length === 0 && !erreur && !chargement ? (
            <p className="kt-partner-dialog__empty">
              Aucun avis publié pour ce partenaire.
            </p>
          ) : null}
        </section>
      </div>
    </dialog>
  );
}

function FenetrePhotoObjet({
  photos,
  index,
  alt,
  onIndexChange,
  onClose,
}: {
  photos: string[];
  index: number;
  alt: string;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}) {
  const fenetre = useRef<HTMLDialogElement>(null);

  const naviguer = (delta: number) => {
    onIndexChange((index + delta + photos.length) % photos.length);
  };

  useEffect(() => {
    const element = fenetre.current;
    if (element && !element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={fenetre}
      className="kt-photo-dialog"
      aria-label={`Photo agrandie : ${alt}`}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) fenetre.current?.close();
      }}
      onKeyDown={(event) => {
        if (photos.length < 2) return;
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          naviguer(-1);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          naviguer(1);
        }
      }}
    >
      <button
        type="button"
        className="kt-photo-dialog__close"
        aria-label="Fermer la photo"
        onClick={() => fenetre.current?.close()}
      >
        <X size={22} aria-hidden="true" />
      </button>
      {photos.length > 1 && (
        <>
          <button
            type="button"
            className="kt-photo-dialog__nav kt-photo-dialog__nav--prev"
            aria-label="Photo précédente"
            onClick={() => naviguer(-1)}
          >
            <ChevronLeft size={28} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="kt-photo-dialog__nav kt-photo-dialog__nav--next"
            aria-label="Photo suivante"
            onClick={() => naviguer(1)}
          >
            <ChevronRight size={28} aria-hidden="true" />
          </button>
          <span className="kt-photo-dialog__counter" aria-live="polite">
            {index + 1} / {photos.length}
          </span>
        </>
      )}
      <img src={photos[index]} alt={`${alt}, photo ${index + 1} sur ${photos.length}`} />
    </dialog>
  );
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

  const stateAnnonce =
    (location.state as { annonce?: AnnonceRecherche } | null)?.annonce ?? null;
  const numericId = Number(id);
  const matchingState =
    stateAnnonce &&
    Number.isFinite(numericId) &&
    Number(stateAnnonce.annonce_id) === numericId
      ? stateAnnonce
      : null;

  const [annonce, setAnnonce] = useState<AnnonceRecherche | null>(
    matchingState,
  );
  const [statut, setStatut] = useState<
    "chargement" | "succes" | "erreur" | "introuvable"
  >("chargement");
  const [erreur, setErreur] = useState("");

  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [modeRecuperation, setModeRecuperation] = useState<
    "main" | "livraison"
  >("main");
  const [modeRetour, setModeRetour] = useState<"main" | "livraison">("main");
  const [modePaiement, setModePaiement] = useState<"main" | "en_ligne">("main");
  const [envoi, setEnvoi] = useState(false);
  const [retour, setRetour] = useState("");
  const [demandeEnvoyee, setDemandeEnvoyee] = useState<{
    token: string;
    annonceId: number;
  } | null>(null);
  const [alerteActivee, setAlerteActivee] = useState(false);
  const [enCoursAlerte, setEnCoursAlerte] = useState(false);
  const [profilOuvert, setProfilOuvert] = useState(false);
  const [photoAgrandie, setPhotoAgrandie] = useState<number | null>(null);
  const [preuveAcceptee, setPreuveAcceptee] = useState(false);
  const [propositions, setPropositions] = useState<AnnonceRecherche[]>([]);
  const [tousAvisVisibles, setTousAvisVisibles] = useState(false);

  const token = useSyncExternalStore(subscribeToSessionToken, getSessionToken);
  const [identite, setIdentite] = useState<{ token: string; id: number | null } | null>(null);
  const identiteCourante = identite?.token === token ? identite : null;

  useEffect(() => {
    if (!token) {
      setIdentite(null);
      return;
    }

    let actif = true;
    fetchProfile(token)
      .then((profil: { id?: number | string } | null) => {
        if (!actif) return;
        const id = Number(profil?.id);
        setIdentite({ token, id: Number.isSafeInteger(id) && id > 0 ? id : null });
      })
      .catch((error: unknown) => {
        if (!actif) return;
        if (error instanceof Error && "status" in error && error.status === 401) {
          clearSessionToken(token);
        }
        setIdentite({ token, id: null });
      });

    return () => {
      actif = false;
    };
  }, [token]);

  const photos = useMemo(() => {
    if (!annonce) return [];
    return [annonce.photo, ...(annonce.photos ?? [])].filter(
      (photo, index, list): photo is string =>
        Boolean(photo) && list.indexOf(photo) === index,
    );
  }, [annonce]);
  const [photoActive, setPhotoActive] = useDefilementPhotos(
    photos.length,
    annonce?.annonce_id,
  );

  useEffect(() => {
    setDemandeEnvoyee(null);
    setTousAvisVisibles(false);
    if (matchingState) {
      setAnnonce(matchingState);
    } else if (!Number.isInteger(numericId) || numericId <= 0) {
      setAnnonce(null);
      setStatut("introuvable");
      return undefined;
    }

    const controller = new AbortController();
    setStatut("chargement");
    setErreur("");

    trouverAnnonceParId(numericId, controller.signal)
      .then((found) => {
        if (controller.signal.aborted) return;
        if (!found) {
          setAnnonce(null);
          setStatut("introuvable");
          return;
        }
        setAnnonce(found);
        setStatut("succes");
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setStatut("erreur");
        setErreur(
          error instanceof Error
            ? error.message
            : "Impossible de charger la fiche objet.",
        );
      });

    return () => controller.abort();
  }, [numericId, matchingState]);

  useEffect(() => {
    if (!annonce) return undefined;
    const controller = new AbortController();
    const options = {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    };
    Promise.all([
      fetch(
        `${apiBase}/recherche?categorie_id=${annonce.categorie_id}&par_page=8&tri=recent`,
        options,
      ).then((response) => response.json()),
      fetch(
        `${apiBase}/recherche?ville=${encodeURIComponent(annonce.ville)}&par_page=8&tri=recent`,
        options,
      ).then((response) => response.json()),
    ])
      .then(([categoryResult, cityResult]) => {
        const merged = [
          ...(categoryResult.data ?? []),
          ...(cityResult.data ?? []),
        ]
          .filter(
            (item: AnnonceRecherche) => item.annonce_id !== annonce.annonce_id,
          )
          .filter(
            (item: AnnonceRecherche, index: number, list: AnnonceRecherche[]) =>
              list.findIndex(
                (candidate) => candidate.annonce_id === item.annonce_id,
              ) === index,
          );
        setPropositions(merged.slice(0, 3));
      })
      .catch(() => {
        if (!controller.signal.aborted) setPropositions([]);
      });
    return () => controller.abort();
  }, [annonce]);

  useEffect(() => {
    if (!annonce) return undefined;
    let actif = true;
    verifierAbonnementObjet(annonce.annonce_id)
      .then((result) => {
        if (actif) setAlerteActivee(result);
      })
      .catch((error: unknown) => {
        if (actif)
          setRetour(
            error instanceof Error
              ? error.message
              : "Impossible de vérifier l’abonnement.",
          );
      });
    return () => {
      actif = false;
    };
  }, [annonce?.annonce_id]);

  const minDate = useMemo(() => {
    const today = todayIso();
    if (!annonce?.date_dispo_debut) return today;
    const dispoStart = annonce.date_dispo_debut.slice(0, 10);
    return dispoStart > today ? dispoStart : today;
  }, [annonce?.date_dispo_debut]);

  const maxDate = annonce?.date_dispo_fin
    ? annonce.date_dispo_fin.slice(0, 10)
    : undefined;

  const nbJours = useMemo(() => {
    if (!dateDebut || !dateFin || dateFin < dateDebut) return 0;
    return (
      Math.round((Date.parse(dateFin) - Date.parse(dateDebut)) / 86_400_000) + 1
    );
  }, [dateDebut, dateFin]);

  if (demandeEnvoyee?.token === token && demandeEnvoyee.annonceId === numericId) {
    return (
      <section className="kt-fiche kt-fiche--state">
        <h1>Demande envoyée</h1>
        <p>
          Cette annonce n’est plus disponible pendant le traitement de votre
          demande.
        </p>
        <Link className="kt-fiche-back-btn" to="/dashboard/reservations">
          Voir mes réservations
        </Link>
      </section>
    );
  }

  if (statut === "chargement" || (
    statut === "succes" && annonce && Number(annonce.annonce_id) !== numericId
  )) {
    return (
      <section className="kt-fiche kt-fiche--state" aria-busy="true">
        <p role="status">Chargement de la fiche objet…</p>
      </section>
    );
  }

  if (statut === "erreur") {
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

  if (statut === "introuvable" || !annonce) {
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
  const livraisonPossible =
    annonce.livraison_possible === true ||
    annonce.livraison_possible === "true" ||
    Number(annonce.livraison_possible) === 1;
  const fraisLivraison = Math.max(0, Number(annonce.frais_livraison) || 0);
  const libelleLivraison = livraisonPossible
    ? `${fraisLivraison > 0 ? "+" : ""}${formatPrixMAD(fraisLivraison)}`
    : "non disponible";
  const prixJour = Number(annonce.prix_par_jour) || 0;
  const caution = Number(annonce.caution) || 0;
  const note =
    annonce.note_moyenne != null ? Number(annonce.note_moyenne) : null;
  const noteEtoiles =
    note === null || !Number.isFinite(note)
      ? 0
      : Math.max(0, Math.min(5, Math.floor(note)));
  const noteTone = note === null ? "empty" : note < 2.5 ? "yellow" : "green";
  const notePartenaire =
    annonce.note_partenaire_moyenne != null
      ? Number(annonce.note_partenaire_moyenne)
      : null;
  const notePartenaireEtoiles =
    notePartenaire === null || !Number.isFinite(notePartenaire)
      ? 0
      : Math.max(0, Math.min(5, Math.floor(notePartenaire)));
  const notePartenaireTone =
    notePartenaire === null
      ? "empty"
      : notePartenaire < 2.5
        ? "yellow"
        : "green";
  const etatLabel = ETAT_LABELS[annonce.etat ?? ""] ?? annonce.etat;
  const marqueModele = [annonce.marque, annonce.modele]
    .filter(Boolean)
    .join(" ");
  const totalLocation = nbJours * prixJour;
  const totalLivraison = livraisonPossible
    ? (modeRecuperation === "livraison" ? fraisLivraison : 0) +
      (modeRetour === "livraison" ? fraisLivraison : 0)
    : 0;
  const totalEstime = totalLocation + totalLivraison + caution;
  const imageSrc = resolveAnnoncePhoto(
    photos[photoActive] ?? null,
    annonce.categorie,
  );
  const proprietaireId = Number(annonce.partenaire_id);
  const estProprietaire = identiteCourante?.id === proprietaireId;
  const reservationAutorisee = !token || (
    identiteCourante?.id != null &&
    Number.isSafeInteger(proprietaireId) &&
    proprietaireId > 0 &&
    !estProprietaire
  );
  const avisObjet = annonce.avis_objet ?? [];
  const avisAffiches = tousAvisVisibles ? avisObjet : avisObjet.slice(0, 3);

  const ouvrirConnexion = () => {
    navigate("/connexion", { state: { authBackground: location } });
  };

  const reserver = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!reservationAutorisee || getSessionToken() !== token) return;
    if (!token) {
      ouvrirConnexion();
      return;
    }

    setRetour("");
    setEnvoi(true);
    try {
      await envoyerReservation(token, {
        annonce_id: annonce.annonce_id,
        date_debut: dateDebut,
        date_fin: dateFin,
        mode_recuperation: livraisonPossible ? modeRecuperation : "main",
        mode_retour: livraisonPossible ? modeRetour : "main",
        mode_paiement: modePaiement,
      });
      setDemandeEnvoyee({ token, annonceId: annonce.annonce_id });
    } catch (error) {
      setRetour(
        error instanceof Error
          ? error.message
          : "Impossible d'envoyer la demande.",
      );
    } finally {
      setEnvoi(false);
    }
  };

  const basculerAlerte = async () => {
    if (!getSessionToken()) {
      ouvrirConnexion();
      return;
    }

    setEnCoursAlerte(true);
    setRetour("");
    try {
      if (alerteActivee) {
        await desactiverAbonnementObjet(annonce.annonce_id);
        setAlerteActivee(false);
        setRetour("Vous ne recevrez plus les modifications de cet objet.");
      } else {
        await activerAbonnementObjet(annonce.annonce_id);
        setAlerteActivee(true);
        setRetour("Vous recevrez les modifications de cet objet.");
      }
    } catch (error) {
      setRetour(
        error instanceof Error
          ? error.message
          : "Impossible de mettre à jour l’abonnement.",
      );
    } finally {
      setEnCoursAlerte(false);
    }
  };

  const ouvrirCarteObjet = () => {
    const params = new URLSearchParams({
      annonce: String(annonce.annonce_id),
      q: annonce.nom,
      ville: annonce.ville,
      categorie_id: String(annonce.categorie_id),
      prix_max: String(prixJour),
    });
    navigate(`/explorer?${params.toString()}#carte`);
  };

  return (
    <div className="kt-fiche">
      <div className="kt-fiche__topbar">
        <button
          type="button"
          className="kt-fiche-back-link"
          onClick={() => {
            if (window.history.length > 1) navigate(-1);
            else navigate("/explorer");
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
            <GaleriePhotos
              photos={
                photos.length > 0
                  ? photos.map((photo) => resolveAnnoncePhoto(photo, annonce.categorie))
                  : [imageSrc]
              }
              alt={annonce.nom}
              activeIndex={photoActive}
              onIndexChange={setPhotoActive}
              onImageClick={(index) => {
                setPhotoActive(index);
                setPhotoAgrandie(index);
              }}
              onImageError={() => resolveFallbackAsset(annonce.categorie)}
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
            <button
              type="button"
              className={`kt-fiche__notify${alerteActivee ? " is-active" : ""}`}
              onClick={basculerAlerte}
              disabled={enCoursAlerte}
              aria-label={
                alerteActivee
                  ? "Désactiver les notifications de modifications de cet objet"
                  : "Être averti si le partenaire modifie cet objet"
              }
              title={
                alerteActivee
                  ? "Notifications de modifications activées"
                  : "Être averti si le partenaire modifie cet objet"
              }
            >
              {alerteActivee ? (
                <BellRing size={18} aria-hidden="true" />
              ) : (
                <Bell size={18} aria-hidden="true" />
              )}
            </button>
          </div>
          {photos.length > 1 && (
            <div className="kt-gallery-thumbs" aria-label="Galerie photos">
              {photos.map((photo, index) => (
                <button
                  type="button"
                  key={photo}
                  className={index === photoActive ? "is-active" : ""}
                  onClick={() => setPhotoActive(index)}
                >
                  <img
                    src={resolveAnnoncePhoto(photo, annonce.categorie)}
                    alt={`${annonce.nom}, vue ${index + 1}`}
                  />
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            className="kt-map-button"
            onClick={ouvrirCarteObjet}
          >
            <MapPin size={16} /> Voir dans la map
          </button>

          <section
            className="kt-equipment-card"
            aria-labelledby="equipment-title"
          >
            <div className="kt-fiche__description">
              <span className="kt-eyebrow">Fiche équipement</span>
              <h2 id="equipment-title">À propos de l’objet</h2>
              <p>
                {annonce.description ||
                  "Un équipement fiable, proposé par un partenaire de la communauté."}
              </p>
            </div>
            <dl className="kt-fiche__facts">
              <div>
                <dt>
                  <MapPin size={16} aria-hidden="true" /> Ville
                </dt>
                <dd>{annonce.ville}</dd>
              </div>
              <div>
                <dt>Marque / modèle</dt>
                <dd>{marqueModele || "—"}</dd>
              </div>
              <div>
                <dt>État</dt>
                <dd>{etatLabel || "—"}</dd>
              </div>
              <div>
                <dt>Dates de disponibilité</dt>
                <dd>
                  Du {formatDateFR(annonce.date_dispo_debut)} au {formatDateFR(annonce.date_dispo_fin)}
                </dd>
              </div>
            </dl>
          </section>
          <section className="kt-partner-card" aria-labelledby="partner-title">
            <div className="kt-partner-card__avatar">
              <UserRound size={20} />
            </div>
            <div>
              <span className="kt-eyebrow">Partenaire</span>
              <h2 id="partner-title">
                {annonce.partenaire || "Partenaire Kritool"}
              </h2>
              <p>Partenaire vérifié · équipement entretenu</p>
            </div>
            {notePartenaire === null || !Number.isFinite(notePartenaire) ? (
              <span className="kt-partner-rating__empty">Aucune note</span>
            ) : (
              <div
                className={`kt-partner-rating kt-partner-rating--${notePartenaireTone}`}
                aria-label={`Note ${notePartenaire.toFixed(1)} sur 5`}
              >
                {Array.from({ length: 5 }, (_, index) => (
                  <Star
                    key={index}
                    size={16}
                    fill={index < notePartenaireEtoiles ? "currentColor" : "none"}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              className="kt-partner-card__profile"
              onClick={() => setProfilOuvert(true)}
            >
              Voir profil
            </button>
          </section>
        </div>

        <div className="kt-fiche__info">
          <div className="kt-fiche__object-head">
            <div className="kt-fiche__tags">
              <span className="kt-fiche__tag">{annonce.categorie}</span>
              {etatLabel && (
                <span className="kt-fiche__tag kt-fiche__tag--etat">
                  {etatLabel}
                </span>
              )}
            </div>
            <h1>{annonce.nom}</h1>
            {marqueModele && <p className="kt-fiche__brand">{marqueModele}</p>}
            <div className="kt-fiche__price-box">
              <div>
                <span className="kt-fiche__price-value">
                  {formatPrixMAD(prixJour)}
                </span>
                <span className="kt-fiche__price-unit"> / jour</span>
              </div>
              <span className="kt-fiche__caution">
                <ShieldCheck size={16} aria-hidden="true" /> Caution :{" "}
                {formatPrixMAD(caution)}
              </span>
            </div>
          </div>
          <section
            className="kt-object-reviews"
            aria-labelledby="object-reviews-title"
          >
            <div className="kt-object-reviews__heading">
              <span className="kt-eyebrow">Avis des clients</span>
              <h2 id="object-reviews-title">
                Retours sur cet objet ({avisObjet.length})
              </h2>
            </div>
            {avisObjet.length ? (
              <>
                <div className="kt-object-reviews__list">
                  {avisAffiches.map((avis) => (
                    <article className="kt-object-review" key={avis.id}>
                      <div className="kt-object-review__avatar" aria-hidden="true">
                        {avis.auteur.slice(0, 1).toLocaleUpperCase() || "C"}
                      </div>
                      <div className="kt-object-review__bubble">
                        <div
                          className="kt-object-review__stars"
                          aria-label={`Note ${avis.note} sur 5`}
                        >
                          {Array.from({ length: 5 }, (_, index) => (
                            <Star
                              key={index}
                              size={14}
                              fill={index < avis.note ? "currentColor" : "none"}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <p>{avis.commentaire}</p>
                        <small>
                          {avis.auteur}
                          {avis.date_publication
                            ? ` · ${formatDateFR(avis.date_publication)}`
                            : ""}
                        </small>
                      </div>
                    </article>
                  ))}
                </div>
                {avisObjet.length > 3 && (
                  <button
                    type="button"
                    className="kt-object-reviews__toggle"
                    aria-expanded={tousAvisVisibles}
                    onClick={() => setTousAvisVisibles((visible) => !visible)}
                  >
                    {tousAvisVisibles ? "Réduire les avis" : "Voir tous les avis"}
                  </button>
                )}
              </>
            ) : (
              <p className="kt-object-reviews__empty">
                Aucun avis publié pour cet objet.
              </p>
            )}
          </section>
        </div>

        {!reservationAutorisee ? (
          <div className="kt-fiche__estimator">
            {estProprietaire ? (
              <span className="kt-fiche__tag kt-fiche__tag--etat">C’est ton objet</span>
            ) : (
              <p role="status">
                {identiteCourante
                  ? "Impossible de vérifier le profil ou le propriétaire de cet objet."
                  : "Vérification du profil…"}
              </p>
            )}
          </div>
        ) : (
          <section
            className="kt-fiche__estimator"
            aria-labelledby="estimator-title"
          >
            <div>
              <span className="kt-eyebrow">Réservation</span>
              <h2 id="estimator-title">Réserver cet objet</h2>
            </div>
            <form onSubmit={reserver}>
              <div className="kt-fiche__dates">
                <label>
                  <span>Date de début</span>
                  <input type="date" required min={minDate} max={maxDate} value={dateDebut}
                    onChange={(event) => {
                      const debut = event.target.value;
                      setDateDebut(debut);
                      if (dateFin && dateFin < debut) setDateFin("");
                    }} />
                </label>
                <label>
                  <span>Date de fin</span>
                  <input type="date" required min={dateDebut || minDate} max={maxDate} value={dateFin}
                    onChange={(event) => setDateFin(event.target.value)} />
                </label>
              </div>

              <div className="kt-recovery-grid">
                <label>
                  <span>Récupération</span>
                  <select value={livraisonPossible ? modeRecuperation : "main"}
                    onChange={(event) => setModeRecuperation(event.target.value as "main" | "livraison")}>
                    <option value="main">En main propre (0 MAD)</option>
                    {livraisonPossible && <option value="livraison">Par livraison ({libelleLivraison})</option>}
                  </select>
                </label>
                <label>
                  <span>Retour</span>
                  <select value={livraisonPossible ? modeRetour : "main"}
                    onChange={(event) => setModeRetour(event.target.value as "main" | "livraison")}>
                    <option value="main">En main propre (0 MAD)</option>
                    {livraisonPossible && <option value="livraison">Par récupération ({libelleLivraison})</option>}
                  </select>
                </label>
              </div>

              <label className="kt-payment-choice">
                <span>Mode de paiement</span>
                <select value={modePaiement} onChange={event => {
                  setModePaiement(event.target.value === "en_ligne" ? "en_ligne" : "main");
                }}>
                  <option value="main">Paiement en main propre</option>
                  <option value="en_ligne">Paiement en ligne</option>
                </select>
              </label>

              <div className="kt-fiche__summary" aria-live="polite">
                <div><span>Location</span><strong>{formatPrixMAD(totalLocation)}</strong></div>
                <div><span>Livraison</span><strong>{formatPrixMAD(totalLivraison)}</strong></div>
                <div className="kt-fiche__summary-total"><span>Total à payer</span><strong>{formatPrixMAD(totalEstime)}</strong></div>
                <div><span>Caution</span><strong>{formatPrixMAD(caution)}</strong></div>
              </div>

              <label className="kt-fiche__notice kt-fiche__proof">
                <input type="checkbox" checked={preuveAcceptee} required
                  onChange={(event) => setPreuveAcceptee(event.target.checked)} />
                <span>J’enregistre l’état de l’objet avant et après utilisation comme preuve.</span>
              </label>

              <div className="kt-fiche__cta-row">
                <button
                  type="submit"
                  className="kt-fiche__cta-primary"
                  disabled={
                    !dateDebut ||
                    !dateFin ||
                    !preuveAcceptee ||
                    envoi
                  }
                  onClick={(event) => {
                    if (!getSessionToken()) {
                      event.preventDefault();
                      ouvrirConnexion();
                    }
                  }}
                >
                  <CheckCircle2 size={18} aria-hidden="true" />{" "}
                  {envoi ? "Envoi…" : "Envoyer la demande"}
                </button>
                <Link to="/explorer" className="kt-fiche__cta-secondary">
                  Voir d’autres outils
                </Link>
              </div>
            </form>
            {retour && (
              <p className="kt-fiche__feedback" role="status">
                {retour}
              </p>
            )}
          </section>
        )}
      </div>
      <section className="kt-proposals" aria-labelledby="propositions à louer">
        <div className="kt-proposals__head">
          <div>
            <span className="kt-eyebrow">Vous pourriez aussi aimer</span>
          </div>
          <Link to={`/explorer?categorie_id=${annonce.categorie_id}`}>
            Voir la catégorie <ChevronRight size={16} />
          </Link>
        </div>
        {propositions.length > 0 ? (
          <div className="kt-proposals__grid">
            {propositions.map((item) => (
              <CarteAnnonceDetail annonce={item} key={item.annonce_id} />
            ))}
          </div>
        ) : (
          <p>Découvrez d’autres outils similaires dans la même catégorie.</p>
        )}
      </section>
      {profilOuvert && (
        <FenetreProfilPartenaire
          partenaireId={annonce.partenaire_id}
          onRequireLogin={ouvrirConnexion}
          onClose={() => setProfilOuvert(false)}
        />
      )}
      {photoAgrandie !== null && (
        <FenetrePhotoObjet
          photos={photos.length > 0
            ? photos.map((photo) => resolveAnnoncePhoto(photo, annonce.categorie))
            : [imageSrc]}
          index={photoAgrandie}
          alt={annonce.nom}
          onIndexChange={(index) => {
            setPhotoActive(index);
            setPhotoAgrandie(index);
          }}
          onClose={() => setPhotoAgrandie(null)}
        />
      )}
    </div>
  );
}
