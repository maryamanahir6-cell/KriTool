import { useEffect, useMemo, useState } from 'react';
import { Package, Plus } from 'lucide-react';
import { Link, useLocation, useOutletContext } from 'react-router-dom';
import {
  changerStatutAnnoncePartenaire,
  chargerAnnoncesPartenaire,
  type AnnoncePartenaire,
} from '../../features/annonces/annonces.api';

type PartenaireContext = { base: string };
type Onglet = 'active' | 'archivee';

const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });

function PhotoAnnonce({ url, nom }: { url: string | null; nom: string }) {
  const [imageInvalide, setImageInvalide] = useState(false);

  if (!url || imageInvalide) return <Package size={48} aria-hidden="true" />;
  return <img src={url} alt={nom} loading="lazy" onError={() => setImageInvalide(true)} />;
}

export default function MesAnnoncesPage() {
  const { base } = useOutletContext<PartenaireContext>();
  const location = useLocation();
  const [annonces, setAnnonces] = useState<AnnoncePartenaire[]>([]);
  const [onglet, setOnglet] = useState<Onglet>('active');
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');
  const [actionErreur, setActionErreur] = useState('');
  const [annonceEnCours, setAnnonceEnCours] = useState<number | null>(null);
  const [confirmation, setConfirmation] = useState<number | null>(null);
  const [rechargement, setRechargement] = useState(0);
  const [message, setMessage] = useState(
    (location.state as { notice?: string } | null)?.notice ?? '',
  );

  useEffect(() => {
    const controller = new AbortController();
    setChargement(true);
    setErreur('');

    void chargerAnnoncesPartenaire(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setAnnonces(items);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setErreur(cause instanceof Error ? cause.message : 'Impossible de charger tes annonces.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setChargement(false);
      });

    return () => controller.abort();
  }, [rechargement]);

  const liste = useMemo(
    () => annonces.filter((annonce) => annonce.statut === onglet),
    [annonces, onglet],
  );

  async function changerStatut(annonce: AnnoncePartenaire, statut: Onglet) {
    setAnnonceEnCours(annonce.annonce_id);
    setActionErreur('');
    setMessage('');
    setConfirmation(null);
    try {
      const updated = await changerStatutAnnoncePartenaire(annonce.annonce_id, statut);
      setAnnonces((current) => current.map((item) =>
        item.annonce_id === updated.annonce_id ? updated : item,
      ));
      setMessage(statut === 'archivee' ? 'Annonce archivée.' : 'Annonce réactivée.');
    } catch (cause) {
      setActionErreur(cause instanceof Error ? cause.message : 'Impossible de mettre à jour cette annonce.');
    } finally {
      setAnnonceEnCours(null);
    }
  }

  return (
    <div className="ws-page">
      <header className="ws-heading">
        <div>
          <h1>Mes annonces</h1>
          <p>Modifiez vos tarifs et organisez votre catalogue.</p>
        </div>
        <div className="ws-actions">
          <Link className="ws-btn ws-btn--primary" to={`${base}/ajouter-annonce`}>
            <Plus size={18} aria-hidden="true" /> Ajouter un équipement
          </Link>
        </div>
      </header>

      {message && <p className="ws-feedback" role="status">{message}</p>}
      {actionErreur && <p className="ws-error" role="alert">{actionErreur}</p>}

      <div className="ws-tabs" aria-label="État des annonces">
        <button type="button" aria-pressed={onglet === 'active'} onClick={() => {
          setOnglet('active');
          setConfirmation(null);
        }}>
          Actives ({annonces.filter((item) => item.statut === 'active').length})
        </button>
        <button type="button" aria-pressed={onglet === 'archivee'} onClick={() => {
          setOnglet('archivee');
          setConfirmation(null);
        }}>
          Archivées ({annonces.filter((item) => item.statut === 'archivee').length})
        </button>
      </div>

      {chargement ? (
        <p className="ws-muted" role="status" aria-live="polite">Chargement de vos annonces…</p>
      ) : erreur ? (
        <section className="ws-panel" role="alert">
          <p className="ws-error">{erreur}</p>
          <button className="ws-btn" type="button" onClick={() => setRechargement((value) => value + 1)}>
            Réessayer
          </button>
        </section>
      ) : liste.length ? (
        <div className="ws-card-grid">
          {liste.map((annonce) => (
            <article className="ws-listing" key={annonce.annonce_id}>
              <div className="ws-listing-image">
                <PhotoAnnonce url={annonce.photo_url} nom={annonce.nom} />
              </div>
              <div className="ws-listing-body">
                <small>{annonce.categorie} · {annonce.ville}</small>
                <h2>{annonce.nom}</h2>
                <p><strong>{argent.format(annonce.prix_par_jour)}</strong> / jour</p>
                <div className="ws-actions">
                  {onglet === 'active' ? (
                    <>
                      <Link className="ws-btn" to={`${base}/annonces/${annonce.annonce_id}/modifier`}>Modifier</Link>
                      <Link className="ws-btn" to={`${base}/premium?listing=${annonce.annonce_id}`}>Premium</Link>
                      {confirmation === annonce.annonce_id ? (
                        <>
                          <button
                            className="ws-btn"
                            type="button"
                            disabled={annonceEnCours === annonce.annonce_id}
                            onClick={() => void changerStatut(annonce, 'archivee')}
                          >
                            {annonceEnCours === annonce.annonce_id ? 'Archivage…' : 'Confirmer l’archivage'}
                          </button>
                          <button className="ws-btn" type="button" onClick={() => setConfirmation(null)}>Annuler</button>
                        </>
                      ) : (
                        <button className="ws-btn" type="button" onClick={() => setConfirmation(annonce.annonce_id)}>
                          Archiver
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      className="ws-btn"
                      type="button"
                      disabled={annonceEnCours === annonce.annonce_id}
                      onClick={() => void changerStatut(annonce, 'active')}
                    >
                      {annonceEnCours === annonce.annonce_id ? 'Réactivation…' : 'Réactiver'}
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="ws-panel">
          <div className="ws-empty">
            <Package size={23} aria-hidden="true" />
            <p>{onglet === 'active' ? 'Aucune annonce active pour le moment.' : 'Aucune annonce archivée.'}</p>
          </div>
        </section>
      )}
    </div>
  );
}