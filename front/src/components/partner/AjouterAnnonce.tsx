import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight, Bell, ChevronDown, ClipboardCheck, Clock3, CloudUpload,
  FileWarning, LayoutGrid, Package, Plus, Settings, Star, X,
} from 'lucide-react';
import { categories, cities } from '../../catalogue';
import { readAnnonceDraft, saveAnnonceDraft, type AnnonceFields } from '../../data/annonceDraft';
import './AjouterAnnonce.css';

const MAX_PHOTOS = 6;
const MAX_PHOTO_SIZE = 2 * 1024 * 1024;
const formats = ['image/png', 'image/jpeg'];
const etats = { neuf: 'Comme neuf', bon: 'Bon état', use: 'Usagé' };
const modes = { retrait: 'Retrait sur place', livraison: 'Retrait ou livraison' };
const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });

const initialFields: AnnonceFields = {
  nom: '',
  categorie: 'diy',
  description: '',
  etat: 'neuf',
  ville: 'tetouan',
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
          setFields({ ...initialFields, ...draft.fields });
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
    if (!files || loading || saving) return;
    const accepted = [...photos];
    const problems = new Set<string>();

    for (const file of files) {
      if (!formats.includes(file.type) || file.size === 0 || file.size > MAX_PHOTO_SIZE) {
        problems.add('Chaque photo doit être un JPG ou PNG de 2 Mo maximum.');
        continue;
      }
      if (accepted.some((photo) => photoKey(photo) === photoKey(file))) continue;
      if (accepted.length >= MAX_PHOTOS) {
        problems.add('Tu peux ajouter jusqu’à 6 photos.');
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

    if (!fields.nom.trim() || !fields.description.trim()) {
      setFormError('Renseigne le nom et la description de l’équipement.');
      return;
    }
    if (photos.length === 0) {
      setFormError('Ajoute au moins une photo avant de prévisualiser.');
      return;
    }

    setFormError('');
    preview.current?.showModal();
  }

  const categorie = categories.find((item) => item.id === fields.categorie)?.title[0];
  const ville = Object.entries(cities).find(([id]) => id === fields.ville)?.[1][0];

  return (
    <div className="pa-shell">
      <aside className="pa-sidebar" aria-label="Espace partenaire">
        <div className="pa-workspace">
          <div><small>Mode démonstration</small><strong>Espace partenaire</strong></div>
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
          <fieldset className="pa-form" disabled={loading || saving}>
            <section className="pa-card" aria-labelledby="pa-photos">
              <h2 id="pa-photos">Photos</h2>
              <div
                className={dragging ? 'pa-dropzone pa-dropzone-active' : 'pa-dropzone'}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!loading && !saving) setDragging(true);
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
                <span>JPG ou PNG · 6 photos maximum · 2 Mo par photo</span>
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
                  <input value={fields.nom} onChange={(event) => changeField('nom', event.target.value)} required maxLength={100} placeholder="Ex. Perceuse-visseuse Makita 18 V" />
                </label>
                <label>
                  Catégorie
                  <select value={fields.categorie} onChange={(event) => changeField('categorie', event.target.value)}>
                    {categories.map(({ id, title }) => <option key={id} value={id}>{title[0]}</option>)}
                  </select>
                </label>
                <label className="pa-wide">
                  Description
                  <textarea value={fields.description} onChange={(event) => changeField('description', event.target.value)} required maxLength={2000} rows={3} placeholder="Décrivez l’état, l’utilisation et les accessoires fournis." />
                </label>
                <label>
                  État
                  <select value={fields.etat} onChange={(event) => changeField('etat', event.target.value)}>
                    {Object.entries(etats).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </label>
                <label>
                  Ville
                  <select value={fields.ville} onChange={(event) => changeField('ville', event.target.value)}>
                    {Object.entries(cities).map(([id, labels]) => <option key={id} value={id}>{labels[0]}</option>)}
                  </select>
                </label>
              </div>
            </section>

            <section className="pa-card" aria-labelledby="pa-tarifs">
              <h2 id="pa-tarifs">Tarification et disponibilité</h2>
              <div className="pa-grid">
                <label>
                  Prix par jour (MAD)
                  <input type="number" min="0.01" step="0.01" required value={fields.prix} onChange={(event) => changeField('prix', event.target.value)} placeholder="120" />
                </label>
                <label>
                  Caution (MAD)
                  <input type="number" min="0" step="0.01" required value={fields.caution} onChange={(event) => changeField('caution', event.target.value)} placeholder="500" />
                </label>
                <label className="pa-wide pa-delivery">
                  Mode de remise
                  <select value={fields.remise} onChange={(event) => changeField('remise', event.target.value)}>
                    {Object.entries(modes).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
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
              <button type="button" className="pa-button" onClick={saveDraft}>
                {saving ? 'Enregistrement…' : 'Enregistrer le brouillon'}
              </button>
              <button ref={previewButton} type="submit" className="pa-button pa-primary">
                Prévisualiser l’annonce <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          </fieldset>
          {loading && <p role="status" className="pa-notice">Chargement du brouillon…</p>}
          {formError && <p role="alert" className="pa-error pa-notice">{formError}</p>}
          {notice && <p role="status" className="pa-notice">{notice}</p>}
        </form>

        <dialog ref={preview} className="pa-preview" aria-labelledby="pa-preview-title" onClose={() => previewButton.current?.focus()}>
          <div className="pa-preview-header">
            <h2 id="pa-preview-title">Prévisualisation de l’annonce</h2>
            <button type="button" className="pa-button pa-close" aria-label="Fermer l’aperçu" onClick={() => preview.current?.close()}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          {photos.length > 0 && <div className="pa-cover"><Photo file={photos[0]} alt={fields.nom} /></div>}
          <h3>{fields.nom}</h3>
          <p className="pa-meta">{[categorie, ville, etats[fields.etat as keyof typeof etats]].filter(Boolean).join(' · ')}</p>
          <p className="pa-description">{fields.description}</p>
          <dl className="pa-summary">
            <div><dt>Prix par jour</dt><dd>{argent.format(Number(fields.prix))}</dd></div>
            <div><dt>Caution</dt><dd>{argent.format(Number(fields.caution))}</dd></div>
            <div><dt>Mode de remise</dt><dd>{modes[fields.remise as keyof typeof modes]}</dd></div>
            <div><dt>Disponibilité</dt><dd>{fields.debut} au {fields.fin}</dd></div>
          </dl>
          {photos.length > 1 && (
            <ul className="pa-photo-list">
              {photos.slice(1).map((file, index) => (
                <li key={photoKey(file)}><Photo file={file} alt={`Photo ${index + 2} de l’équipement`} /></li>
              ))}
            </ul>
          )}
          <p className="pa-meta">Aperçu local · Brouillon non publié</p>
        </dialog>
      </section>
    </div>
  );
}
