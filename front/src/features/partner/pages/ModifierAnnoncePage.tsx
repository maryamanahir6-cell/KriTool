import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  chargerAnnoncePartenaire,
  chargerCategoriesAnnonce,
  modifierAnnoncePartenaire,
  type AnnoncePartenaire,
  type CategorieAnnonce,
} from '../../annonces/annonces.api';

import { ImagePlus, Trash2, Image as IconePhoto, Package, CalendarDays, Coins, ArrowLeft, Save, ChevronLeft, ChevronRight } from 'lucide-react';
import { lireGalerie, type Photo, type PhotoServeur } from './photosAnnonce';
import { useDefilementPhotos } from '../../catalogue/useDefilementPhotos';
import styles from './ModifierAnnoncePage.module.css';

function Miniature({ item }: { item: Photo }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if ('photo' in item) return;
    const apercu = URL.createObjectURL(item.fichier);
    setUrl(apercu);
    return () => URL.revokeObjectURL(apercu);
  }, [item]);
  const src = 'photo' in item ? item.photo.url : url;
  return src ? <img src={src} alt={'photo' in item ? 'Photo enregistrée' : item.fichier.name} /> : null;
}

function Diaporama({ photos, couverture, nom, details }: {
  photos: Photo[]; couverture: string | null; nom: string; details: string;
}) {
  const [position, setPosition] = useDefilementPhotos(photos.length);
  const index = Math.min(position, Math.max(0, photos.length - 1));
  const multiple = photos.length > 1;

  function avancer(delta: number) {
    setPosition((index + delta + photos.length) % photos.length);
  }

  return <section className={styles['edition-apercu']} aria-label="Aperçu des photos de l’annonce">
    <div className={styles['edition-piste']} style={{ transform: 'translateX(-' + index * 100 + '%)' }}>
      {photos.length ? photos.map((p, i) =>
        <div className={styles['edition-diapo']} key={p.cle} aria-hidden={i !== index}><Miniature item={p} /></div>)
        : couverture ? <img src={couverture} alt="Couverture actuelle" /> : <IconePhoto size={32} />}
    </div>
    <div className={styles['edition-legende']}><strong>{nom || 'Équipement'}</strong><span>{details}</span></div>
    {multiple && <nav className={styles['edition-commandes']} aria-label="Commandes du diaporama">
      <button type="button" onClick={() => avancer(-1)} aria-label="Photo précédente"><ChevronLeft size={16} /></button>
      <span>{index + 1} / {photos.length}</span>
      <button type="button" onClick={() => avancer(1)} aria-label="Photo suivante"><ChevronRight size={16} /></button>
    </nav>}
  </section>;
}

type PartenaireContext = { base: string };
type ChampsFormulaire = {
  nom: string;
  categorie_id: string;
  description: string;
  marque: string;
  modele: string;
  etat: string;
  quantite: string;
  caution: string;
  valeur: string;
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
  quantite: '1',
  caution: '0',
  valeur: '',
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
    quantite: String(annonce.quantite),
    caution: String(annonce.caution),
    valeur: annonce.valeur === null ? '' : String(annonce.valeur),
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
  const [initiales, setInitiales] = useState<PhotoServeur[] | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [avisPhotos, setAvisPhotos] = useState('');
  const sequence = useRef(0);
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
          setInitiales(galerie);
          setPhotos((galerie ?? []).map(photo => ({ cle: 'photo-' + photo.id, photo })));
          setAnnonce(item);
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

  function ajouter(fichiers: File[]) {
    setAvisPhotos('');
    if (!fichiers.length) return;
    if (photos.length + fichiers.length > 8) {
      setAvisPhotos('Maximum 8 photos. Places disponibles : ' + Math.max(0, 8 - photos.length) + '.');
      return;
    }
    if (fichiers.some(f => !['image/jpeg', 'image/png'].includes(f.type) || !f.size || f.size > 5 * 1024 * 1024)) {
      setAvisPhotos('Sélectionnez des fichiers JPG ou PNG de 5 Mo maximum chacun.');
      return;
    }
    setPhotos([...photos, ...fichiers.map(fichier => ({ cle: 'ajout-' + ++sequence.current, fichier }))]);
  }

  async function enregistrer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!annonce || verrou.current || erreurCategories) return;
    if (initiales && (photos.length < 1 || photos.length > 8)) {
      setAvisPhotos('Conservez entre 1 et 8 photos.');
      return;
    }
    if (initiales && (photos.length !== initiales.length || photos.some(p => 'fichier' in p))) {
      setErreur('Le serveur ne prend pas encore en charge la modification des photos. Aucune modification n’a été envoyée. Restaurez la galerie d’origine pour enregistrer les autres champs.');
      return;
    }
    verrou.current = true;

    setEnregistrement(true);
    setErreur('');
    const valeur = champs.valeur.trim();
    try {
      const donnees = {
        nom: champs.nom.trim(),
        categorie_id: Number(champs.categorie_id),
        description: champs.description.trim(),
        marque: champs.marque.trim(),
        modele: champs.modele.trim(),
        etat: champs.etat,
        quantite: Number(champs.quantite),
        caution: Number(champs.caution),
        valeur: valeur ? Number(valeur) : null,
        prix_par_jour: Number(champs.prix_par_jour),
        ville: champs.ville.trim(),
        date_dispo_debut: champs.date_dispo_debut,
        date_dispo_fin: champs.date_dispo_fin,
      };
      await modifierAnnoncePartenaire(annonce.annonce_id, donnees);
      navigate(`${base}/annonces`, { state: { notice: 'Annonce modifiée avec succès.' } });
    } catch (cause) {
      const status = cause && typeof cause === 'object' && 'status' in cause ? cause.status : undefined;
      verrou.current = false;
      if (status === 422) setErreur('Certains champs ou fichiers ont été refusés. Vérifiez les dates, les montants et les photos.');
      else if (status === 413) setErreur('L’ensemble des fichiers dépasse la taille acceptée par le serveur.');
      else setErreur('Enregistrement non confirmé. Votre saisie reste disponible dans cet onglet.');
      setEnregistrement(false);
    }
  }

  return (
    <div className={`ws-page ${styles['edition-page']}`}>
      <header className="ws-heading">
        <div>
          <h1>Modifier une annonce</h1>
          {annonce && <p>{annonce.nom}</p>}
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
                <label>Quantité
                <input name="quantite" type="number" min="1" max="999" step="1" value={champs.quantite} onChange={(event) => modifierChamp('quantite', event.target.value)} required />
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
                <label>Caution (MAD)
                <input name="caution" type="number" min="0" step="0.01" value={champs.caution} onChange={(event) => modifierChamp('caution', event.target.value)} required />
              </label>
                <label>Valeur estimée (MAD)
                <input name="valeur" type="number" min="0" step="0.01" value={champs.valeur} onChange={(event) => modifierChamp('valeur', event.target.value)} />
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
            <fieldset className={`ws-panel ${styles['edition-photos']}`} disabled={enregistrement}>
              <legend><IconePhoto size={18} /> Photos de l’annonce</legend>
              <Diaporama photos={photos} couverture={annonce.photo_url} nom={champs.nom}
                details={[champs.ville, champs.prix_par_jour && champs.prix_par_jour + ' MAD / jour'].filter(Boolean).join(' · ')} />
              {initiales === null ? <>
                
                <p role="status">La galerie complète est indisponible. Vous pouvez modifier les autres informations.</p>
              </> : <>
                <p aria-live="polite"><strong>{photos.length} / 8</strong> photos · 1 minimum</p>
                <div className={styles['edition-miniatures']}>{photos.map((p, i) =>
                  <div className={styles['edition-vignette']} key={p.cle}>
                    <Miniature item={p} />
                    <button type="button" aria-label={'Retirer la photo ' + (i + 1)} title="Retirer la photo"
                      disabled={photos.length === 1} onClick={() => {
                        setPhotos(photos.filter(item => item.cle !== p.cle)); setAvisPhotos('');
                      }}><Trash2 size={16} aria-hidden="true" /></button>
                  </div>)}</div>
                <input type="file" ref={selecteur} accept="image/jpeg,image/png" multiple hidden onChange={event => {
                  const fichiers = Array.from(event.currentTarget.files ?? []);
                  event.currentTarget.value = ''; ajouter(fichiers);
                }} />
                <button type="button" className={`ws-btn ${styles['edition-ajouter']}`} disabled={photos.length >= 8} onClick={() => selecteur.current?.click()}>
                  <ImagePlus size={17} /> Ajouter des photos</button>
                <p>JPG ou PNG · 5 Mo maximum par photo.</p>
                {photos.length === 1 && <p>Pour remplacer la dernière photo, ajoutez d’abord sa remplaçante.</p>}
                {avisPhotos && <p role="alert" className="ws-error">{avisPhotos}</p>}
              </>}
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