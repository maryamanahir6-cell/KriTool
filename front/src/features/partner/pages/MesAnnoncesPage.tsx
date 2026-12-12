import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Package, Plus, Sparkles } from 'lucide-react';
import { Link, useLocation, useOutletContext } from 'react-router-dom';
import {
  changerStatutAnnoncePartenaire,
  chargerAnnoncesPartenaire,
  type AnnoncePartenaire,
} from '../../annonces/annonces.api';

import { chargerOptionsPremium, creerSessionPaiementPremium } from '../api/premium.api';
import FormulairePremium from '../components/FormulairePremium';
import styles from './MesAnnoncesPage.module.css';

type PartenaireContext = { base: string };
type Onglet = 'active' | 'archivee';

const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });

function PhotoAnnonce({ url, nom }: { url: string | null; nom: string }) {
  const [imageInvalide, setImageInvalide] = useState(false);

  if (!url || imageInvalide) return <Package size={48} aria-hidden="true" />;
  return <img src={url} alt={nom} loading="lazy" onError={() => setImageInvalide(true)} />;
}

function BoutonPremium({ id, ouvert, ouvrir }: { id: number; ouvert: boolean; ouvrir: () => void }) {
  const [etat, setEtat] = useState<'inconnu' | 'attente' | 'payable' | 'autre' | 'erreur'>('inconnu');
  const [tentative, setTentative] = useState(0);
  const [demandeId, setDemandeId] = useState<number>();
  const [occupe, setOccupe] = useState(false);
  const verrou = useRef(false);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    if (ouvert) return;
    let controller: AbortController;
    function actualiser() {
      controller?.abort();
      setEtat('inconnu');
      controller = new AbortController();
      const { signal } = controller;
      chargerOptionsPremium(id, signal).then(options => {
        if (signal.aborted) return;
        const d = options.demande_a_payer ?? options.demande_en_cours;
        setDemandeId(d?.id);
        if (d?.statut_demande === 'acceptee' && ['en_attente', 'autorise'].includes(d.statut_paiement)) {
          setEtat('payable');
        } else {
          setEtat(d?.statut_demande === 'en_attente' ? 'attente' : 'autre');
        }
      }).catch(() => {
        if (!signal.aborted) {
          setEtat('erreur');
          setDemandeId(undefined);
        }
      });
    }
    actualiser();
    window.addEventListener('focus', actualiser);
    return () => { controller?.abort(); window.removeEventListener('focus', actualiser); };
  }, [id, ouvert, tentative]);

  async function agir() {
    if (verrou.current || etat === 'inconnu') return;
    if (etat === 'erreur') {
      setEtat('inconnu');
      setTentative(n => n + 1);
      return;
    }
    if (etat !== 'payable' || demandeId == null) { ouvrir(); return; }
    verrou.current = true;
    setOccupe(true);
    setErreur('');
    try {
      const url = await creerSessionPaiementPremium(demandeId);
      window.location.assign(url);
    } catch (cause) {
      setErreur(cause instanceof Error ? cause.message : 'Paiement indisponible.');
      verrou.current = false;
      setOccupe(false);
    }
  }

  if (etat === 'inconnu' && !occupe) {
    return <span className="ws-btn" role="status" aria-label="Vérification du statut Premium">…</span>;
  }

  return <>
    <button type="button" className={etat === 'payable' ? 'ws-btn ws-btn--primary' : 'ws-btn'}
      disabled={occupe} onClick={agir}>
      <Sparkles size={16} aria-hidden="true" />
      {occupe ? 'Ouverture…' : etat === 'payable' ? 'Payer' : etat === 'attente' ? 'En attente' : etat === 'erreur' ? 'Réessayer' : 'Premium'}
    </button>
    {erreur && <span role="alert" className="ws-error">{erreur}</span>}
  </>;
}

export default function MesAnnoncesPage() {
  const { base } = useOutletContext<PartenaireContext>();
  const location = useLocation();
  const [annonces, setAnnonces] = useState<AnnoncePartenaire[]>([]);
  const [onglet, setOnglet] = useState<Onglet>('active');
  const [annoncePremium, setAnnoncePremium] = useState<number | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');
  const [actionErreur, setActionErreur] = useState('');
  const [annonceEnCours, setAnnonceEnCours] = useState<number | null>(null);
  const [confirmation, setConfirmation] = useState<number | null>(null);
  const dialogueArchivage = useRef<HTMLDialogElement>(null);
  const ongletActives = useRef<HTMLButtonElement>(null);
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

  const annonceChoisie = annonces.find(item => item.annonce_id === annoncePremium && item.statut === 'active');

  const annonceAArchiver = annonces.find(item => item.annonce_id === confirmation && item.statut === 'active');
  const archivageEnCours = annonceAArchiver != null && annonceEnCours === annonceAArchiver.annonce_id;

  useEffect(() => {
    const dialogue = dialogueArchivage.current;
    if (annonceAArchiver && dialogue && !dialogue.open) dialogue.showModal();
  }, [annonceAArchiver]);

  async function changerStatut(annonce: AnnoncePartenaire, statut: Onglet) {
    setAnnonceEnCours(annonce.annonce_id);
    setActionErreur('');
    setMessage('');
    try {
      const updated = await changerStatutAnnoncePartenaire(annonce.annonce_id, statut);
      if (statut === 'archivee') {
        dialogueArchivage.current?.close();
        setConfirmation(null);
        ongletActives.current?.focus();
      }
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
      {actionErreur && !annonceAArchiver && <p className="ws-error" role="alert">{actionErreur}</p>}

      <div className="ws-tabs" aria-label="État des annonces">
        <button ref={ongletActives} type="button" aria-pressed={onglet === 'active'} onClick={() => {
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
        <div className={`ws-card-grid ${styles.mesAnnoncesGrille}`}>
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
                      <BoutonPremium id={annonce.annonce_id} ouvert={annoncePremium === annonce.annonce_id}
                        ouvrir={() => setAnnoncePremium(annonce.annonce_id)} />
                      <button className="ws-btn" type="button" disabled={annonceEnCours !== null} onClick={() => {
                        setActionErreur('');
                        setConfirmation(annonce.annonce_id);
                      }}>
                        Archiver
                      </button>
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
      {annonceAArchiver && (
        <dialog
          ref={dialogueArchivage}
          className={styles.annonceArchiveDialog}
          aria-labelledby="annonce-archive-title"
          aria-describedby="annonce-archive-description"
          onCancel={event => {
            if (archivageEnCours) event.preventDefault();
          }}
          onClose={() => {
            setConfirmation(null);
            setActionErreur('');
          }}
        >
          <span className={styles.annonceArchiveIcon}><Archive size={23} aria-hidden="true" /></span>
          <h2 id="annonce-archive-title">Archiver cette annonce ?</h2>
          <p id="annonce-archive-description">
            <strong>{annonceAArchiver.nom}</strong> passera dans l’onglet « Archivées », où vous pourrez la réactiver.
          </p>
          {actionErreur && <p className="ws-error" role="alert">{actionErreur}</p>}
          <div className={styles.annonceArchiveActions}>
            <button className="ws-btn" type="button" autoFocus disabled={archivageEnCours}
              onClick={() => dialogueArchivage.current?.close()}>Annuler</button>
            <button className="ws-btn ws-btn--primary" type="button" disabled={archivageEnCours}
              onClick={() => void changerStatut(annonceAArchiver, 'archivee')}>
              {archivageEnCours ? 'Archivage…' : 'Archiver'}
            </button>
          </div>
        </dialog>
      )}
      {annonceChoisie && <FormulairePremium
        key={annonceChoisie.annonce_id}
        annonceId={annonceChoisie.annonce_id}
        nomAnnonce={annonceChoisie.nom}
        onClose={() => setAnnoncePremium(null)}
      />}
    </div>
  );
}