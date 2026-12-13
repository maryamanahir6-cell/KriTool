import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Sparkles, X } from 'lucide-react';
import { chargerOptionsPremium, creerDemandePremium, creerSessionPaiementPremium, type OptionsPremium } from '../api/premium.api';
import styles from './FormulairePremium.module.css';

type Props = { annonceId: number; nomAnnonce: string; onClose: () => void };

const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });
const duree = (semaines: number) => `${semaines} semaine${semaines === 1 ? '' : 's'}`;
const messageErreur = (erreur: unknown) => erreur instanceof Error ? erreur.message : 'Une erreur est survenue.';

export default function FormulairePremium({ annonceId, nomAnnonce, onClose }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const titreEtape = useRef<HTMLHeadingElement>(null);
  const envoiEnCours = useRef(false);
  const [options, setOptions] = useState<OptionsPremium | null>(null);
  const [forfaitId, setForfaitId] = useState<number | null>(null);
  const [recap, setRecap] = useState(false);
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');
  const [tentative, setTentative] = useState(0);
  const demande = options?.demande_a_payer ?? options?.demande_en_cours;
  const payable = demande?.statut_demande === 'acceptee'
    && ['en_attente', 'autorise'].includes(demande.statut_paiement);
  const forfait = options?.forfaits.find(option => option.id === forfaitId);
  const indisponible = options?.annonce.statut !== 'active';
  const actif = options?.annonce.premium_actif;

  useEffect(() => {
    const element = dialogue.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    let controller: AbortController;
    function actualiser() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      chargerOptionsPremium(annonceId, signal).then(data => {
      if (signal.aborted) return;
      setOptions(data);
      setForfaitId(id => data.forfaits.some(f => f.id === id) ? id : data.forfaits[0]?.id ?? null);
      setChargement(false);
    }).catch(cause => {
      if (signal.aborted) return;
      setErreur(messageErreur(cause));
      setChargement(false);
    });
    }
    actualiser();
    window.addEventListener('focus', actualiser);
    return () => { controller?.abort(); window.removeEventListener('focus', actualiser); };
  }, [annonceId, tentative]);

  useEffect(() => {
    if (recap || demande || actif) titreEtape.current?.focus();
  }, [recap, demande, actif]);

  function fermer() {
    if (!envoiEnCours.current) dialogue.current?.close();
  }

  async function payer() {
    if (!demande || !payable || envoiEnCours.current) return;
    envoiEnCours.current = true;
    setEnvoi(true);
    setErreur('');
    try {
      const url = await creerSessionPaiementPremium(demande.id);
      window.location.assign(url);
    } catch (cause) {
      setErreur(messageErreur(cause));
      envoiEnCours.current = false;
      setEnvoi(false);
    }
  }

  async function envoyer() {
    if (!options || !forfait || demande || actif || indisponible || envoiEnCours.current) return;
    envoiEnCours.current = true;
    setEnvoi(true);
    setErreur('');
    try {
      const resultat = await creerDemandePremium(annonceId, forfait.id);
      setOptions({ ...options, demande_en_cours: resultat });
    } catch (cause) {
      if (cause && typeof cause === 'object' && 'status' in cause && cause.status === 409) {
        const actualisees = await chargerOptionsPremium(annonceId).catch(() => null);
        if (actualisees?.demande_en_cours) {
          setOptions(actualisees);
          return;
        }
      }
      setErreur(messageErreur(cause));
    } finally {
      envoiEnCours.current = false;
      setEnvoi(false);
    }
  }

  return (
    <dialog ref={dialogue} className={styles['premium-dialog']} aria-labelledby="premium-title" onClose={onClose}
      onCancel={event => { if (envoiEnCours.current) event.preventDefault(); }}>
      <header className={styles['premium-header']}>
        <span className={styles['premium-icon']}><Sparkles size={22} aria-hidden="true" /></span>
        <div>
          <h2 id="premium-title">Premium</h2>
          <p>{options?.annonce.nom ?? nomAnnonce}</p>
        </div>
        <button type="button" className={styles['premium-close']} onClick={fermer} disabled={envoi} aria-label="Fermer">
          <X size={21} aria-hidden="true" />
        </button>
      </header>
      {chargement ? (
        <div className={styles['premium-body']}><p role="status">Chargement des forfaits…</p></div>
      ) : !options ? (
        <div className={styles['premium-body']}>
          <p role="alert">{erreur}</p>
          <div className={styles['premium-actions']}>
            <button className="ws-btn" type="button" onClick={() => {
              setErreur('');
              setChargement(true);
              setTentative(value => value + 1);
            }}>Réessayer</button>
          </div>
        </div>
      ) : demande ? (
        <div className={styles['premium-body']}>
          <h3 ref={titreEtape} tabIndex={-1}><CheckCircle2 size={20} aria-hidden="true" /> {demande.statut_demande === 'acceptee' ? 'Demande Premium acceptée' : 'Demande Premium en attente'}</h3>
          <p>Référence {demande.reference}</p>
          <p>{duree(demande.duree_semaines)} · {argent.format(demande.montant)}</p>
          {erreur && <p role="alert">{erreur}</p>}
          <div className={styles['premium-actions']}>
            <button className="ws-btn" type="button" onClick={fermer} disabled={envoi}>Retour à mes annonces</button>
            {payable && <button className="ws-btn ws-btn--primary" type="button" onClick={payer} disabled={envoi}>
              {envoi ? 'Ouverture du paiement…' : 'Payer le forfait'}
            </button>}
          </div>
        </div>
      ) : actif || indisponible || !forfait ? (
        <div className={styles['premium-body']}>
          <h3 ref={titreEtape} tabIndex={-1}>{actif ? 'Mise en avant active' : 'Forfaits indisponibles'}</h3>
          {actif && options.annonce.premium_fin ? <p>Fin de la mise en avant le {options.annonce.premium_fin.split('-').reverse().join('/')}.</p>
            : indisponible && !actif ? <p>Seules les annonces actives peuvent être mises en avant.</p>
              : !actif && <p>Aucun forfait Premium n’est proposé actuellement.</p>}
          <div className={styles['premium-actions']}><button className="ws-btn" type="button" onClick={fermer}>Retour à mes annonces</button></div>
        </div>
      ) : recap ? (
        <div className={styles['premium-body']}>
          <h3 ref={titreEtape} tabIndex={-1}>Vérifier le forfait</h3>
          <dl className={styles['premium-recap']}>
            <div><dt>Durée</dt><dd>{duree(forfait.duree_semaines)}</dd></div>
            <div><dt>Prix total</dt><dd>{argent.format(forfait.prix)}</dd></div>
          </dl>
          {erreur && <p role="alert">{erreur}</p>}
          <div className={styles['premium-actions']}>
            <button className="ws-btn" type="button" disabled={envoi} onClick={() => {
              setErreur('');
              setRecap(false);
            }}><ArrowLeft size={16} aria-hidden="true" /> Modifier</button>
            <button className="ws-btn ws-btn--primary" type="button" disabled={envoi} onClick={() => void envoyer()}>
              {envoi ? 'Envoi…' : 'Envoyer la demande'}
            </button>
          </div>
        </div>
      ) : (
        <form className={styles['premium-body']} onSubmit={event => { event.preventDefault(); setRecap(true); }}>
          <fieldset className={styles['premium-plans']}>
            <legend>Choisir la durée</legend>
            <div className={styles['premium-plan-grid']}>
              {options.forfaits.map(option => (
                <label className={styles['premium-plan']} key={option.id}>
                  <input type="radio" name="premium-duree" value={option.id}
                    checked={forfaitId === option.id} onChange={() => setForfaitId(option.id)} />
                  <span className={styles['premium-plan-label']}>{duree(option.duree_semaines)}</span>
                  <strong>{argent.format(option.prix)}</strong>
                  <span className={styles['premium-plan-check']} aria-hidden="true"><Check size={15} /></span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className={styles['premium-actions']}>
            <button className="ws-btn" type="button" onClick={fermer}>Annuler</button>
            <button className="ws-btn ws-btn--primary" type="submit">Continuer</button>
          </div>
        </form>
      )}
    </dialog>
  );
}
