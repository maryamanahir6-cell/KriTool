import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, CloudUpload, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cities } from '../../../catalogue';
import { clearAnnonceDraft, readAnnonceDraft, type AnnonceFields } from '../data/annonceDraft';
import { chargerCategoriesAnnonce, publierAnnonce, type CategorieAnnonce } from '../../annonces/annonces.api';
import GaleriePhotos from '../../../components/common/GaleriePhotos';
import NotificationPartenaire from '../../../components/partner/NotificationPartenaire';
import styles from './AjouterAnnonce.module.css';

const MIN_PHOTOS = 1;
const MAX_PHOTOS = 8;
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const formats = ['image/png', 'image/jpeg'];
const etats = { neuf: 'Comme neuf', bon: 'Bon état', use: 'Usagé' };
const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });

const initialFields: AnnonceFields = {
  nom: '',
  categorie: '',
  marque: '',
  modele: '',
  quantite: '1',
  fraisLivraison: '0',
  description: '',
  etat: 'neuf',
  ville: 'Tétouan',
  prix: '',
  caution: '',
  remise: 'retrait',
  debut: '',
  fin: '',
};

function Photo({ file, alt }: { file: File; alt: string }) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    const nextUrl = URL.createObjectURL(file);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [file]);

  return url ? <img src={url} alt={alt} /> : null;
}

function photoKey(file: File) {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export default function AjouterAnnonce() {
  const [fields, setFields] = useState(initialFields);
  const [photos, setPhotos] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [publicationNotice, setPublicationNotice] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [formError, setFormError] = useState('');
  const [categories, setCategories] = useState<CategorieAnnonce[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoryError, setCategoryError] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const publicationEnCours = useRef(false);
  const [dragging, setDragging] = useState(false);

  const picker = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLDialogElement>(null);
  const previewButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let mounted = true;

    async function restoreDraft() {
      try {
        const draft = await readAnnonceDraft();
        if (mounted && draft) {
          const stored = draft.fields;
          const ancienneVille = Object.entries(cities).find(([id]) => id === stored.ville)?.[1][0];
          setFields({
            ...initialFields,
            ...stored,
            categorie: /^[1-9][0-9]*$/.test(stored.categorie) ? stored.categorie : '',
            ville: ancienneVille ?? stored.ville,
            quantite: '1',
            fraisLivraison: '0',
            remise: 'retrait',
          });
          setPhotos(draft.photos.slice(0, MAX_PHOTOS));
          if (draft.photos.length > MAX_PHOTOS) {
            setNotice(`Votre brouillon contenait plus de ${MAX_PHOTOS} images. Les ${MAX_PHOTOS} premières ont été conservées.`);
          }
        }
      } catch {
        if (mounted) setNotice('Le brouillon local n’a pas pu être chargé.');
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void restoreDraft();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function loadCategories() {
      try {
        const items = await chargerCategoriesAnnonce(controller.signal);
        if (!controller.signal.aborted) setCategories(items);
      } catch (error) {
        if (!controller.signal.aborted) {
          setCategoryError(error instanceof Error ? error.message : 'Impossible de charger les catégories.');
        }
      } finally {
        if (!controller.signal.aborted) setLoadingCategories(false);
      }
    }
    void loadCategories();
    return () => controller.abort();
  }, []);

  function changeField(name: keyof AnnonceFields, value: string) {
    setFields((current) => {
      const next = { ...current, [name]: value };
      if (name === 'debut' && next.fin < next.debut) next.fin = '';
      return next;
    });
    setNotice('');
    setFormError('');
  }

  function addPhotos(files: FileList | null) {
    if (!files || loading || publishing) return;
    const selected = Array.from(files);
    if (selected.length === 0) return;

    const problems = new Set<string>();
    const valid: File[] = [];

    for (const file of selected) {
      if (!formats.includes(file.type) || file.size === 0 || file.size > MAX_PHOTO_SIZE) {
        problems.add('Chaque image doit être un fichier JPG ou PNG de 5 Mo maximum.');
        continue;
      }
      valid.push(file);
    }

    setPhotos((current) => {
      const next = [...current];
      for (const file of valid) {
        if (next.some((photo) => photoKey(photo) === photoKey(file))) continue;
        if (next.length >= MAX_PHOTOS) {
          problems.add(`Vous pouvez ajouter ${MAX_PHOTOS} photos maximum.`);
          break;
        }
        next.push(file);
      }
      return next;
    });

    setPhotoError([...problems].join(' '));
    setFormError('');
    setNotice('');
  }

  const previewUrls = useMemo(
    () => photos.map((file) => URL.createObjectURL(file)),
    [photos],
  );

  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  function removePhoto(file: File) {
    setPhotos((current) => current.filter((photo) => photoKey(photo) !== photoKey(file)));
    setPhotoError('');
    setFormError('');
    setNotice('');
  }

  function openPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!fields.nom.trim() || !fields.ville.trim()) {
      setFormError('Renseigne le nom de l’équipement et sa ville.');
      return;
    }
    if (!categorie) {
      setFormError('Sélectionne une catégorie disponible.');
      return;
    }
    if (photos.length < MIN_PHOTOS || photos.length > MAX_PHOTOS) {
      setFormError(`Ajoute entre ${MIN_PHOTOS} et ${MAX_PHOTOS} photos avant de prévisualiser.`);
      return;
    }

    setFormError('');
    setPublishError('');
    preview.current?.showModal();
  }

  async function handlePublish() {
    if (publicationEnCours.current) return;
    publicationEnCours.current = true;
    setPublishing(true);
    setPublishError('');

    try {
      await publierAnnonce(fields, photos);
      preview.current?.close();
      setFields(initialFields);
      setPhotos([]);
      setPhotoError('');
      setNotice('');
      setPublicationNotice('Annonce publiée avec succès.');
      try {
        await clearAnnonceDraft();
      } catch {
        setNotice('L’ancien brouillon n’a pas pu être supprimé de ce navigateur.');
      }
    } catch (error) {
      setPublishError(error instanceof Error ? error.message : 'Impossible de publier l’annonce.');
    } finally {
      publicationEnCours.current = false;
      setPublishing(false);
      if (!preview.current?.open) requestAnimationFrame(() => previewButton.current?.focus());
    }
  }

  const categorie = categories.find((item) => String(item.id) === fields.categorie)?.nom;

  return (
    <div className="pa-shell pa-shell--embedded">
      {publicationNotice && <NotificationPartenaire message={publicationNotice} onDismiss={() => setPublicationNotice('')} />}
      <section className="pa-content" aria-labelledby="pa-title">
        <header className="pa-heading">
          <Link className="ws-btn" to="/partner/annonces">Retour aux annonces</Link>
          <h1 id="pa-title">Ajouter un équipement</h1>
          <p>Publiez une annonce claire pour recevoir des demandes pertinentes.</p>
        </header>

        <form onSubmit={openPreview}>
          <fieldset className="pa-form" disabled={loading || publishing}>
            <section className="pa-card" aria-labelledby="pa-photos">
              <h2 id="pa-photos">Photo de l’équipement</h2>
              <div
                className={dragging ? `${styles['pa-dropzone']} ${styles['pa-dropzone-active']}` : styles['pa-dropzone']}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!loading && !publishing) setDragging(true);
                }}
                onDragLeave={(event) => {
                  if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
                  setDragging(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  addPhotos(event.dataTransfer.files);
                }}
              >
                <CloudUpload size={24} aria-hidden="true" />
                <strong>
                  {photos.length > 0
                    ? `${photos.length} / ${MAX_PHOTOS} photo${photos.length > 1 ? 's' : ''} sélectionnée${photos.length > 1 ? 's' : ''}`
                    : 'Déposez vos images ici'}
                </strong>
                <span>Entre {MIN_PHOTOS} et {MAX_PHOTOS} photos · JPG ou PNG · 5 Mo maximum par image</span>
                <input
                  ref={picker}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png"
                  hidden
                  onChange={(event) => {
                    addPhotos(event.currentTarget.files);
                    event.currentTarget.value = '';
                  }}
                />
                <button
                  type="button"
                  className="pa-button"
                  disabled={photos.length >= MAX_PHOTOS}
                  onClick={() => picker.current?.click()}
                >
                  {photos.length >= MAX_PHOTOS
                    ? 'Limite de 8 photos atteinte'
                    : photos.length > 0
                      ? 'Ajouter d’autres images'
                      : 'Choisir des images'}
                </button>
              </div>
              {photoError && <p className={styles['pa-error']} role="alert">{photoError}</p>}
              {photos.length > 0 && (
                <ul className="pa-photo-list">
                  {photos.map((file) => (
                    <li key={photoKey(file)}>
                      <Photo file={file} alt="Aperçu de la photo de l’équipement" />
                      <button type="button" className="pa-remove" aria-label="Retirer la photo de l’équipement" onClick={() => removePhoto(file)}>
                        <X size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={styles['pa-card']} aria-labelledby="pa-infos">
              <h2 id="pa-infos">Informations générales</h2>
              <div className={styles['pa-grid']}>
                <label>
                  Nom de l’équipement
                  <input value={fields.nom} onChange={(event) => changeField('nom', event.target.value)} required maxLength={120} placeholder="Ex. Perceuse-visseuse Makita 18 V" />
                </label>
                <label>
                  Catégorie
                  <select required disabled={loadingCategories || !!categoryError} value={fields.categorie} onChange={(event) => changeField('categorie', event.target.value)}>
                    <option value="">{loadingCategories ? 'Chargement…' : 'Sélectionner une catégorie'}</option>
                    {categories.map(({ id, nom }) => <option key={id} value={id}>{nom}</option>)}
                  </select>
                </label>
                <label className={styles['pa-wide']}>
                  Description (facultative)
                  <textarea value={fields.description} onChange={(event) => changeField('description', event.target.value)} maxLength={5000} rows={3} placeholder="Décrivez l’état, l’utilisation et les accessoires fournis." />
                </label>
                <label>
                  État
                  <select value={fields.etat} onChange={(event) => changeField('etat', event.target.value)}>
                    {Object.entries(etats).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
                <label>
                  Ville
                  <input required maxLength={80} value={fields.ville} onChange={(event) => changeField('ville', event.target.value)} />
                </label>
                <label>
                  Marque (facultative)
                  <input maxLength={80} value={fields.marque} onChange={(event) => changeField('marque', event.target.value)} />
                </label>
                <label>
                  Modèle (facultatif)
                  <input maxLength={80} value={fields.modele} onChange={(event) => changeField('modele', event.target.value)} />
                </label>
              </div>
            </section>

            <section className={styles['pa-card']} aria-labelledby="pa-tarifs">
              <h2 id="pa-tarifs">Tarification et disponibilité</h2>
              <div className={styles['pa-grid']}>
                <label>
                  Prix par jour (MAD)
                  <input type="number" min="0.01" max="99999999" step="0.01" required value={fields.prix} onChange={(event) => changeField('prix', event.target.value)} placeholder="120" />
                </label>
                <label>
                  Caution (MAD)
                  <input type="number" min="0" max="99999999" step="0.01" required value={fields.caution} onChange={(event) => changeField('caution', event.target.value)} placeholder="500" />
                </label>
                <label>
                  Disponible à partir du
                  <input type="date" required value={fields.debut} onChange={(event) => changeField('debut', event.target.value)} />
                </label>
                <label>
                  Disponible jusqu’au
                  <input type="date" required min={fields.debut || undefined} value={fields.fin} onChange={(event) => changeField('fin', event.target.value)} />
                </label>
              </div>
            </section>

            <div className="pa-actions">
              <button ref={previewButton} type="submit" disabled={loadingCategories || !!categoryError} className="pa-button pa-primary">
                Prévisualiser l’annonce <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          </fieldset>
          {loading && <p role="status" className={styles['pa-notice']}>Chargement du brouillon…</p>}
          {categoryError && <p role="alert" className={`${styles['pa-error']} ${styles['pa-notice']}`}>{categoryError} Recharge la page pour réessayer.</p>}
          {formError && <p role="alert" className={`${styles['pa-error']} ${styles['pa-notice']}`}>{formError}</p>}
          {notice && <p role="status" className={styles['pa-notice']}>{notice}</p>}
        </form>

        <dialog ref={preview} className={styles['pa-preview']} aria-labelledby="pa-preview-title" onClose={() => previewButton.current?.focus()} onCancel={(event) => {
          if (publicationEnCours.current) event.preventDefault();
        }}>
          <div className={styles['pa-preview-header']}>
            <h2 id="pa-preview-title">Prévisualisation de l’annonce</h2>
            <button type="button" className={`${styles['pa-button']} ${styles['pa-close']}`} aria-label="Fermer l’aperçu" disabled={publishing} onClick={() => preview.current?.close()}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          {previewUrls.length > 0 && (
            <div className="pa-cover">
              <GaleriePhotos photos={previewUrls} alt={fields.nom || 'Aperçu'} />
            </div>
          )}
          <h3>{fields.nom}</h3>
          <p className={styles['pa-meta']}>{[categorie, fields.ville, etats[fields.etat as keyof typeof etats]].filter(Boolean).join(' · ')}</p>
          <p className={styles['pa-description']}>{fields.description}</p>
          <dl className={styles['pa-summary']}>
            <div><dt>Prix par jour</dt><dd>{argent.format(Number(fields.prix))}</dd></div>
            <div><dt>Caution</dt><dd>{argent.format(Number(fields.caution))}</dd></div>
            <div><dt>Disponibilité</dt><dd>{fields.debut} au {fields.fin}</dd></div>
          </dl>
          {publishError && <p role="alert" className="pa-error">{publishError}</p>}
          <div className="pa-actions">
            <button type="button" className="pa-button pa-primary" disabled={publishing} onClick={handlePublish}>
              {publishing ? 'Publication…' : 'Publier l’annonce'}
            </button>
          </div>
        </dialog>
      </section>
    </div>
  );
}
