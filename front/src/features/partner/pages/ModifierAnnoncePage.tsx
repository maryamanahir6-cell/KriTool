import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  chargerAnnoncePartenaire,
  chargerCategoriesAnnonce,
  type AnnoncePartenaire,
  type CategorieAnnonce,
} from '../../annonces/annonces.api';

import { ImagePlus, Image as IconePhoto, Package, CalendarDays, Coins, ArrowLeft, Save, X } from 'lucide-react';
import GaleriePhotos from '../../../components/common/GaleriePhotos';
import { enregistrerGalerie, lireGalerie, type Photo, type PhotoServeur } from './photosAnnonce';
import styles from './ModifierAnnoncePage.module.css';

const MIN_PHOTOS = 1;
const MAX_PHOTOS = 8;

type PartenaireContext = { base: string };
type ChampsFormulaire = {
  nom: string;
  categorie_id: string;
  description: string;
  marque: string;
  modele: string;
  etat: string;

  caution: string;

  livraison_possible: boolean;
  frais_livraison: string;
  prix_par_jour: string;
  ville: string;
  date_dispo_debut: string;
  date_dispo_fin: string;
};

const etatInitial: ChampsFormulaire = {
  nom: '',
  categorie_id: '',
  description: '',
  marque: '',
  modele: '',
  etat: 'bon',

  caution: '0',

  livraison_possible: false,
  frais_livraison: '0',
  prix_par_jour: '',
  ville: '',
  date_dispo_debut: '',
  date_dispo_fin: '',
};

function champsDepuisAnnonce(annonce: AnnoncePartenaire): ChampsFormulaire {
  return {
    nom: annonce.nom,
    categorie_id: String(annonce.categorie_id),
    description: annonce.description ?? '',
    marque: annonce.marque ?? '',
    modele: annonce.modele ?? '',
    etat: annonce.etat,

    caution: String(annonce.caution),

    livraison_possible: Boolean(annonce.livraison_possible),
    frais_livraison: String(annonce.frais_livraison),
    prix_par_jour: String(annonce.prix_par_jour),
    ville: annonce.ville,
    date_dispo_debut: annonce.date_dispo_debut,
    date_dispo_fin: annonce.date_dispo_fin,
  };
}

export default function ModifierAnnoncePage() {
  const { listingId } = useParams();
  return <Edition key={listingId} listingId={listingId} />;
}

function Edition({ listingId }: { listingId?: string }) {
  const { base } = useOutletContext<PartenaireContext>();
  const navigate = useNavigate();
  const id = Number(listingId);
  const [annonce, setAnnonce] = useState<AnnoncePartenaire | null>(null);
  const [photosInitiales, setPhotosInitiales] = useState<PhotoServeur[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [avisPhotos, setAvisPhotos] = useState('');

  const [apercusFichiers, setApercusFichiers] = useState(new Map<string, string>());

  useEffect(() => {
    const urls = new Map<string, string>();
    for (const item of photos) {
      if ('fichier' in item) urls.set(item.cle, URL.createObjectURL(item.fichier));
    }
    setApercusFichiers(urls);
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [photos]);

  const apercuUrls = useMemo(
    () =>
      photos
        .map((item) => ('photo' in item ? item.photo.url : apercusFichiers.get(item.cle) ?? ''))
        .filter(Boolean),
    [photos, apercusFichiers],
  );

  const selecteur = useRef<HTMLInputElement>(null);
  const verrou = useRef(false);
  const [champs, setChamps] = useState(etatInitial);
  const [categories, setCategories] = useState<CategorieAnnonce[]>([]);
  const [chargement, setChargement] = useState(true);
  const [chargementCategories, setChargementCategories] = useState(true);
  const [erreur, setErreur] = useState('');
  const [erreurCategories, setErreurCategories] = useState('');
  const [enregistrement, setEnregistrement] = useState(false);
  const [rechargementCategories, setRechargementCategories] = useState(0);

  useEffect(() => {
    if (!Number.isSafeInteger(id) || id < 1) {
      setErreur('Identifiant d’annonce invalide.');
      setChargement(false);
      return;
    }

    const controller = new AbortController();
    void chargerAnnoncePartenaire(id, controller.signal)
      .then((item) => {
        if (!controller.signal.aborted) {
          const galerie = lireGalerie((item as AnnoncePartenaire & { photos?: unknown }).photos);
          const initiales: PhotoServeur[] =
            galerie && galerie.length > 0
              ? galerie
              : item.photo_url
                ? [{ id: item.photo_url, url: item.photo_url }]
                : [];
          setPhotosInitiales(initiales);
          setPhotos(initiales.map((p) => ({ cle: `srv:${p.id}`, photo: p })));
          setAnnonce({ ...item, photo_url: item.photo_url || initiales[0]?.url || null });
          setChamps(champsDepuisAnnonce(item));
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setErreur(cause instanceof Error ? cause.message : 'Impossible de charger cette annonce.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setChargement(false);
      });

    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    setChargementCategories(true);
    setErreurCategories('');
    void chargerCategoriesAnnonce(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setCategories(items);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setErreurCategories(cause instanceof Error ? cause.message : 'Impossible de charger les catégories.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setChargementCategories(false);
      });

    return () => controller.abort();
  }, [rechargementCategories]);

  function modifierChamp(name: keyof ChampsFormulaire, value: string) {
    setChamps((current) => ({ ...current, [name]: value }));
  }

  function choisirPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    const problemes = new Set<string>();
    const valides: File[] = [];

    for (const fichier of Array.from(files)) {
      if (!['image/jpeg', 'image/png'].includes(fichier.type) || fichier.size === 0 || fichier.size > 5 * 1024 * 1024) {
        problemes.add('Chaque image doit être un fichier JPG ou PNG de 5 Mo maximum.');
        continue;
      }
      valides.push(fichier);
    }

    setPhotos((current) => {
      const next = [...current];
      for (const fichier of valides) {
        const cle = `file:${fichier.name}:${fichier.size}:${fichier.lastModified}`;
        if (next.some((item) => item.cle === cle)) continue;
        if (next.length >= MAX_PHOTOS) {
          problemes.add(`Vous pouvez ajouter ${MAX_PHOTOS} photos maximum.`);
          break;
        }
        next.push({ cle, fichier });
      }
      return next;
    });

    setAvisPhotos([...problemes].join(' '));
  }

  function retirerPhoto(cle: string) {
    if (photos.length <= MIN_PHOTOS) {
      setAvisPhotos('Une annonce doit contenir au moins 1 photo.');
      return;
    }
    setPhotos((current) => current.filter((item) => item.cle !== cle));
    setAvisPhotos('');
  }

  async function enregistrer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!annonce || verrou.current || erreurCategories) return;
    if (photos.length < MIN_PHOTOS || photos.length > MAX_PHOTOS) {
      setAvisPhotos(`Une annonce doit contenir entre ${MIN_PHOTOS} et ${MAX_PHOTOS} photos.`);
      return;
    }
    verrou.current = true;

    setEnregistrement(true);
    setErreur('');
    try {
      const donnees = {
        nom: champs.nom.trim(),
        categorie_id: Number(champs.categorie_id),
        description: champs.description.trim(),
        marque: champs.marque.trim(),
        modele: champs.modele.trim(),
        etat: champs.etat,

        caution: Number(champs.caution),

        prix_par_jour: Number(champs.prix_par_jour),
        livraison_possible: (champs.livraison_possible ? 1 : 0) as 0 | 1,
        frais_livraison: champs.livraison_possible ? Number(champs.frais_livraison) : 0,
        ville: champs.ville.trim(),
        date_dispo_debut: champs.date_dispo_debut,
        date_dispo_fin: champs.date_dispo_fin,
      };
      await enregistrerGalerie(annonce.annonce_id, donnees, photos, photosInitiales);
      navigate(`${base}/annonces`, { state: { notice: 'Annonce modifiée avec succès.' } });
    } catch (cause) {
      const status = cause && typeof cause === 'object' && 'status' in cause ? cause.status : undefined;
      verrou.current = false;
      if (status === 422) setErreur('Certains champs ou fichiers ont été refusés. Vérifiez les dates, les montants et les photos.');
      else if (status === 413) setErreur('L’ensemble des fichiers dépasse la taille acceptée par le serveur.');
      else if (cause instanceof Error && cause.message === 'Galerie non confirmée') {
        setErreur('Les photos n’ont pas été confirmées. Vérifiez l’annonce avant de réessayer.');
      } else setErreur('Enregistrement non confirmé. Votre saisie reste disponible dans cet onglet.');
      setEnregistrement(false);
    }
  }

  return (
    <div className={`ws-page ${styles['edition-page']}`}>
      <header className="ws-heading">
        <div>
          <h1>{annonce?.nom?.trim() ? `Modifier ${annonce.nom.trim()}` : 'Modifier une annonce'}</h1>
        </div>
        <div className="ws-actions">
          <Link className="ws-btn" to={`${base}/annonces`}><ArrowLeft size={16} /> Mes annonces</Link>
        </div>
      </header>

      {erreur && <p className="ws-error" role="alert">{erreur}</p>}
      {erreurCategories && (
        <div className="ws-error" role="alert">
          <p>{erreurCategories}</p>
          <button className="ws-btn" type="button" onClick={() => setRechargementCategories((value) => value + 1)}>
            Réessayer les catégories
          </button>
        </div>
      )}
      {chargement ? (
        <p className="ws-muted" role="status" aria-live="polite">Chargement de l’annonce…</p>
      ) : annonce ? (
          <form className={styles['edition-annonce']} onSubmit={(event) => void enregistrer(event)}>
            <div className={styles['edition-sections']}>
            <fieldset className={`ws-panel ${styles['edition-fiche']}`} disabled={enregistrement}>
              <legend><Package size={17} /> Équipement</legend>
              <div className="ws-form"><div className="ws-grid">
                <label>Nom de l’équipement
                <input name="nom" value={champs.nom} onChange={(event) => modifierChamp('nom', event.target.value)} required maxLength={120} />
              </label>
                <label>Catégorie
                <select
                  name="categorie_id"
                  value={champs.categorie_id}
                  onChange={(event) => modifierChamp('categorie_id', event.target.value)}
                  required
                  disabled={chargementCategories || Boolean(erreurCategories)}
                >
                  <option value="">Choisir une catégorie</option>
                  {categories.map((categorie) => (
                    <option key={categorie.id} value={categorie.id}>{categorie.nom}</option>
                  ))}
                </select>
              </label>
                <label>État
                <select name="etat" value={champs.etat} onChange={(event) => modifierChamp('etat', event.target.value)} required>
                  <option value="neuf">Comme neuf</option>
                  <option value="bon">Bon état</option>
                  <option value="use">Usagé</option>
                </select>
              </label>
                <label>Marque
                <input name="marque" value={champs.marque} onChange={(event) => modifierChamp('marque', event.target.value)} maxLength={80} />
              </label>
                <label>Modèle
                <input name="modele" value={champs.modele} onChange={(event) => modifierChamp('modele', event.target.value)} maxLength={80} />
              </label>
                <label>Description
              <textarea name="description" rows={4} maxLength={5000} value={champs.description} onChange={(event) => modifierChamp('description', event.target.value)} />
            </label>
              </div></div>
            </fieldset>
            <fieldset className={`ws-panel ${styles['edition-fiche']}`} disabled={enregistrement}>
              <legend><Coins size={17} /> Tarifs</legend>
              <div className="ws-form"><div className="ws-grid">
                <label>Prix par jour (MAD)
                <input name="prix_par_jour" type="number" min="0.01" step="0.01" value={champs.prix_par_jour} onChange={(event) => modifierChamp('prix_par_jour', event.target.value)} required />
              </label>
                <label>
                  <input type="checkbox" checked={champs.livraison_possible}
                    onChange={(event) => setChamps(courants => ({ ...courants, livraison_possible: event.target.checked }))} />
                  Livraison possible
                </label>
                {champs.livraison_possible && (
                  <label>Prix de livraison par trajet (MAD)
                    <input type="number" min="0" max="99999999" step="0.01" required
                      value={champs.frais_livraison} onChange={(event) => modifierChamp('frais_livraison', event.target.value)} />
                  </label>
                )}
                <label>Caution (MAD)
                <input name="caution" type="number" min="0" step="0.01" value={champs.caution} onChange={(event) => modifierChamp('caution', event.target.value)} required />
              </label>
              </div></div>
            </fieldset>
            <fieldset className={`ws-panel ${styles['edition-fiche']}`} disabled={enregistrement}>
              <legend><CalendarDays size={17} /> Lieu et disponibilité</legend>
              <div className="ws-form"><div className="ws-grid">
                <label>Ville
                <input name="ville" value={champs.ville} onChange={(event) => modifierChamp('ville', event.target.value)} required maxLength={80} />
              </label>
                <label>Date de disponibilité — début
                <input name="date_dispo_debut" type="date" value={champs.date_dispo_debut} onChange={(event) => modifierChamp('date_dispo_debut', event.target.value)} required />
              </label>
                <label>Date de disponibilité — fin
                <input name="date_dispo_fin" type="date" min={champs.date_dispo_debut} value={champs.date_dispo_fin} onChange={(event) => modifierChamp('date_dispo_fin', event.target.value)} required />
              </label>
              </div></div>
            </fieldset>
            </div>
            <fieldset className={"ws-panel " + styles["edition-photos"]} disabled={enregistrement}>
              <legend><IconePhoto size={18} /> Photos de l’annonce ({photos.length}/{MAX_PHOTOS})</legend>
              <div className={styles["edition-apercu"]}>
                {apercuUrls.length > 0 && <GaleriePhotos photos={apercuUrls} alt={champs.nom || 'Équipement'} compact />}
                <div className={styles["edition-legende"]}>
                  <strong>{champs.nom || 'Équipement'}</strong>
                  <span>{[champs.ville, champs.prix_par_jour && champs.prix_par_jour + ' MAD / jour'].filter(Boolean).join(' · ')}</span>
                </div>
              </div>
              <p>Entre {MIN_PHOTOS} et {MAX_PHOTOS} photos · JPG ou PNG · 5 Mo maximum par image</p>
              {photos.length > 0 && (
                <div className={styles["edition-miniatures"]}>
                  {photos.map((item, idx) => {
                    const url = 'photo' in item ? item.photo.url : apercusFichiers.get(item.cle) ?? '';
                    return (
                      <div className={styles["edition-vignette"]} key={item.cle}>
                        {url && <img src={url} alt={`${champs.nom || 'Équipement'} — vue ${idx + 1}`} />}
                        <button
                          type="button"
                          aria-label={`Retirer la photo ${idx + 1}`}
                          disabled={photos.length <= MIN_PHOTOS}
                          onClick={() => retirerPhoto(item.cle)}
                        >
                          <X size={15} aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              <input
                type="file"
                ref={selecteur}
                multiple
                accept="image/jpeg,image/png"
                hidden
                onChange={(event) => {
                  choisirPhotos(event.currentTarget.files);
                  event.currentTarget.value = '';
                }}
              />
              <button
                type="button"
                className={"ws-btn " + styles["edition-ajouter"]}
                disabled={photos.length >= MAX_PHOTOS}
                onClick={() => selecteur.current?.click()}
              >
                <ImagePlus size={17} /> {photos.length >= MAX_PHOTOS ? 'Limite de 8 photos atteinte' : 'Ajouter des photos'}
              </button>
              {avisPhotos && <p role="alert" className="ws-error">{avisPhotos}</p>}
            </fieldset>
            <div className="ws-actions">
              <button className="ws-btn ws-btn--primary" type="submit" disabled={enregistrement || chargementCategories || Boolean(erreurCategories)}>
                <Save size={16} /> {enregistrement ? 'Enregistrement…' : 'Enregistrer les modifications'}
              </button>
            </div>
          </form>
      ) : null}
    </div>
  );
}