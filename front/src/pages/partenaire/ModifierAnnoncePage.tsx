import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  chargerAnnoncePartenaire,
  chargerCategoriesAnnonce,
  modifierAnnoncePartenaire,
  type AnnoncePartenaire,
  type CategorieAnnonce,
} from '../../features/annonces/annonces.api';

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
  const { base } = useOutletContext<PartenaireContext>();
  const navigate = useNavigate();
  const id = Number(listingId);
  const [annonce, setAnnonce] = useState<AnnoncePartenaire | null>(null);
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

  async function enregistrer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!annonce || enregistrement || erreurCategories) return;

    setEnregistrement(true);
    setErreur('');
    const valeur = champs.valeur.trim();
    try {
      await modifierAnnoncePartenaire(annonce.annonce_id, {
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
      });
      navigate(`${base}/annonces`, { state: { notice: 'Annonce modifiée avec succès.' } });
    } catch (cause) {
      setErreur(cause instanceof Error ? cause.message : 'Impossible d’enregistrer les modifications.');
      setEnregistrement(false);
    }
  }

  return (
    <div className="ws-page">
      <header className="ws-heading">
        <div>
          <h1>Modifier une annonce</h1>
          {annonce && <p>{annonce.nom}</p>}
        </div>
        <div className="ws-actions">
          <Link className="ws-btn" to={`${base}/annonces`}>Retour aux annonces</Link>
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
        <section className="ws-panel">
          <form className="ws-form" onSubmit={(event) => void enregistrer(event)}>
            <div className="ws-grid">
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
              <label>Ville
                <input name="ville" value={champs.ville} onChange={(event) => modifierChamp('ville', event.target.value)} required maxLength={80} />
              </label>
              <label>Prix par jour (MAD)
                <input name="prix_par_jour" type="number" min="0.01" step="0.01" value={champs.prix_par_jour} onChange={(event) => modifierChamp('prix_par_jour', event.target.value)} required />
              </label>
              <label>Caution (MAD)
                <input name="caution" type="number" min="0" step="0.01" value={champs.caution} onChange={(event) => modifierChamp('caution', event.target.value)} required />
              </label>
              <label>Valeur estimée (MAD)
                <input name="valeur" type="number" min="0" step="0.01" value={champs.valeur} onChange={(event) => modifierChamp('valeur', event.target.value)} />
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
              <label>Date de disponibilité — début
                <input name="date_dispo_debut" type="date" value={champs.date_dispo_debut} onChange={(event) => modifierChamp('date_dispo_debut', event.target.value)} required />
              </label>
              <label>Date de disponibilité — fin
                <input name="date_dispo_fin" type="date" min={champs.date_dispo_debut} value={champs.date_dispo_fin} onChange={(event) => modifierChamp('date_dispo_fin', event.target.value)} required />
              </label>
            </div>
            <label>Description
              <textarea name="description" rows={4} maxLength={5000} value={champs.description} onChange={(event) => modifierChamp('description', event.target.value)} />
            </label>
            <div className="ws-actions">
              <button className="ws-btn ws-btn--primary" type="submit" disabled={enregistrement || chargementCategories || Boolean(erreurCategories)}>
                {enregistrement ? 'Enregistrement…' : 'Enregistrer les modifications'}
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}