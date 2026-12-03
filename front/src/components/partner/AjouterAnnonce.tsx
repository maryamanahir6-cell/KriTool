import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight, Bell, ChevronDown, ClipboardCheck, Clock3, CloudUpload,
  FileWarning, LayoutGrid, Package, Plus, Settings, Star, X,
} from 'lucide-react';
import { cities } from '../../catalogue';
import { clearAnnonceDraft, readAnnonceDraft, saveAnnonceDraft, type AnnonceFields } from '../../data/annonceDraft';
import { chargerCategoriesAnnonce, publierAnnonce, type CategorieAnnonce } from '../../features/annonces/annonces.api';
import './AjouterAnnonce.css';

const MAX_PHOTOS = 8;
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;
const formats = ['image/png', 'image/jpeg'];
const etats = { neuf: 'Comme neuf', bon: 'Bon état', use: 'Usagé' };
const modes = { retrait: 'Retrait sur place', livraison: 'Retrait ou livraison' };
const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });

const initialFields: AnnonceFields = {
  nom: '',
  categorie: '',
  marque: '',
  modele: '',
  quantite: '1',
  valeur: '',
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

const partnerMenu = [
  { title: 'Vue d’ensemble', Icon: LayoutGrid },
  { title: 'Mes équipements', Icon: Package },
  { title: 'Ajouter un équipement', Icon: Plus, active: true },
  { title: 'Demandes reçues', Icon: ClipboardCheck },
  { title: 'Locations actives', Icon: Package },
  { title: 'Historique', Icon: Clock3 },
  { title: 'Avis', Icon: Star },
  { title: 'Notifications', Icon: Bell },
  { title: 'Réclamations', Icon: FileWarning },
  { title: 'Paramètres', Icon: Settings },
];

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
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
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
          });
          setPhotos(draft.photos);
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
    if (!files || loading || saving || publishing) return;
    const accepted = [...photos];
    const problems = new Set<string>();

    for (const file of files) {
      if (!formats.includes(file.type) || file.size === 0 || file.size > MAX_PHOTO_SIZE) {
        problems.add('Chaque photo doit être un JPG ou PNG de 5 Mo maximum.');
        continue;
      }
      if (accepted.some((photo) => photoKey(photo) === photoKey(file))) continue;
      if (accepted.length >= MAX_PHOTOS) {
        problems.add('Tu peux ajouter jusqu’à 8 photos.');
        break;
      }
      accepted.push(file);
    }

    setPhotos(accepted);
    setPhotoError([...problems].join(' '));
    setFormError('');
    setNotice('');
  }

  function removePhoto(file: File) {
    setPhotos((current) => current.filter((photo) => photoKey(photo) !== photoKey(file)));
    setPhotoError('');
    setFormError('');
    setNotice('');
  }

  async function saveDraft() {
    setSaving(true);
    setNotice('');
    try {
      await saveAnnonceDraft({ fields, photos });
      setNotice('Brouillon enregistré sur ce navigateur.');
    } catch {
      setNotice('Le brouillon n’a pas pu être enregistré. Vérifie le stockage de ton navigateur.');
    } finally {
      setSaving(false);
    }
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
    if (photos.length === 0) {
      setFormError('Ajoute au moins une photo avant de prévisualiser.');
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
      const annonce = await publierAnnonce(fields, photos);
      preview.current?.close();
      setFields(initialFields);
      setPhotos([]);
      setPhotoError('');
      const message = `Annonce publiée (n° ${annonce.annonce_id}).`;
      try {
        await clearAnnonceDraft();
        setNotice(message);
      } catch {
        setNotice(`${message} L’ancien brouillon n’a pas pu être supprimé de ce navigateur.`);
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
    <div className="pa-shell">
      <aside className="pa-sidebar" aria-label="Espace partenaire">
        <div className="pa-workspace">
          <div><small>Annonces</small><strong>Espace partenaire</strong></div>
          <ChevronDown size={16} aria-hidden="true" />
        </div>
        <ul className="pa-menu">
          {partnerMenu.map(({ title, Icon, active }) => (
            <li key={title} className={active ? 'pa-menu-active' : undefined} aria-current={active ? 'page' : undefined}>
              <Icon size={16} aria-hidden="true" />
              <span>{title}</span>
            </li>
          ))}
        </ul>
      </aside>

      <section className="pa-content" aria-labelledby="pa-title">
        <header className="pa-heading">
          <h1 id="pa-title">Ajouter un équipement</h1>
          <p>Publiez une annonce claire pour recevoir des demandes pertinentes.</p>
        </header>

        <form onSubmit={openPreview}>
          <fieldset className="pa-form" disabled={loading || saving || publishing}>
            <section className="pa-card" aria-labelledby="pa-photos">
              <h2 id="pa-photos">Photos</h2>
              <div
                className={dragging ? 'pa-dropzone pa-dropzone-active' : 'pa-dropzone'}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!loading && !saving && !publishing) setDragging(true);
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
                <strong>Déposez vos photos ici</strong>
                <span>JPG ou PNG · 8 photos maximum · 5 Mo par photo</span>
                <input
                  ref={picker}
                  type="file"
                  accept="image/jpeg,image/png"
                  multiple
                  hidden
                  onChange={(event) => {
                    addPhotos(event.currentTarget.files);
                    event.currentTarget.value = '';
                  }}
                />
                <button type="button" className="pa-button" onClick={() => picker.current?.click()}>
                  Parcourir
                </button>
              </div>
              {photoError && <p className="pa-error" role="alert">{photoError}</p>}
              {photos.length > 0 && (
                <ul className="pa-photo-list">
                  {photos.map((file, index) => (
                    <li key={photoKey(file)}>
                      <Photo file={file} alt={`Photo ${index + 1} de l’équipement`} />
                      <button type="button" className="pa-remove" aria-label={`Retirer la photo ${index + 1}`} onClick={() => removePhoto(file)}>
                        <X size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="pa-card" aria-labelledby="pa-infos">
              <h2 id="pa-infos">Informations générales</h2>
              <div className="pa-grid">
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
                <label className="pa-wide">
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
                <label>
                  Quantité
                  <input type="number" min="1" max="999" step="1" required value={fields.quantite} onChange={(event) => changeField('quantite', event.target.value)} />
                </label>
              </div>
            </section>

            <section className="pa-card" aria-labelledby="pa-tarifs">
              <h2 id="pa-tarifs">Tarification et disponibilité</h2>
              <div className="pa-grid">
                <label>
                  Prix par jour (MAD)
                  <input type="number" min="0.01" max="99999999" step="0.01" required value={fields.prix} onChange={(event) => changeField('prix', event.target.value)} placeholder="120" />
                </label>
                <label>
                  Caution (MAD)
                  <input type="number" min="0" max="99999999" step="0.01" required value={fields.caution} onChange={(event) => changeField('caution', event.target.value)} placeholder="500" />
                </label>
                <label>
                  Valeur estimée (MAD, facultative)
                  <input type="number" min="0" max="99999999" step="0.01" value={fields.valeur} onChange={(event) => changeField('valeur', event.target.value)} />
                </label>
                <label className="pa-wide pa-delivery">
                  Mode de remise
                  <select value={fields.remise} onChange={(event) => changeField('remise', event.target.value)}>
                    {Object.entries(modes).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
                {fields.remise === 'livraison' && (
                  <label>
                    Frais de livraison (MAD)
                    <input type="number" min="0" max="99999999" step="0.01" required value={fields.fraisLivraison} onChange={(event) => changeField('fraisLivraison', event.target.value)} />
                  </label>
                )}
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
              <button type="button" className="pa-button" onClick={saveDraft}>
                {saving ? 'Enregistrement…' : 'Enregistrer le brouillon'}
              </button>
              <button ref={previewButton} type="submit" disabled={loadingCategories || !!categoryError} className="pa-button pa-primary">
                Prévisualiser l’annonce <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          </fieldset>
          {loading && <p role="status" className="pa-notice">Chargement du brouillon…</p>}
          {categoryError && <p role="alert" className="pa-error pa-notice">{categoryError} Recharge la page pour réessayer.</p>}
          {formError && <p role="alert" className="pa-error pa-notice">{formError}</p>}
          {notice && <p role="status" className="pa-notice">{notice}</p>}
        </form>

        <dialog ref={preview} className="pa-preview" aria-labelledby="pa-preview-title" onClose={() => previewButton.current?.focus()} onCancel={(event) => {
          if (publicationEnCours.current) event.preventDefault();
        }}>
          <div className="pa-preview-header">
            <h2 id="pa-preview-title">Prévisualisation de l’annonce</h2>
            <button type="button" className="pa-button pa-close" aria-label="Fermer l’aperçu" disabled={publishing} onClick={() => preview.current?.close()}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          {photos.length > 0 && <div className="pa-cover"><Photo file={photos[0]} alt={fields.nom} /></div>}
          <h3>{fields.nom}</h3>
          <p className="pa-meta">{[categorie, fields.ville, etats[fields.etat as keyof typeof etats]].filter(Boolean).join(' · ')}</p>
          <p className="pa-description">{fields.description}</p>
          <dl className="pa-summary">
            <div><dt>Prix par jour</dt><dd>{argent.format(Number(fields.prix))}</dd></div>
            <div><dt>Caution</dt><dd>{argent.format(Number(fields.caution))}</dd></div>
            <div><dt>Mode de remise</dt><dd>{modes[fields.remise as keyof typeof modes]}</dd></div>
            <div><dt>Quantité</dt><dd>{fields.quantite}</dd></div>
            {fields.remise === 'livraison' && <div><dt>Frais de livraison</dt><dd>{argent.format(Number(fields.fraisLivraison))}</dd></div>}
            <div><dt>Disponibilité</dt><dd>{fields.debut} au {fields.fin}</dd></div>
          </dl>
          {photos.length > 1 && (
            <ul className="pa-photo-list">
              {photos.slice(1).map((file, index) => (
                <li key={photoKey(file)}><Photo file={file} alt={`Photo ${index + 2} de l’équipement`} /></li>
              ))}
            </ul>
          )}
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
