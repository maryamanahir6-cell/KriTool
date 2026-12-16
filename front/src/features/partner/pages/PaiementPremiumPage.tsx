import { libelleDureePremium } from "../api/premium.api";
﻿import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarDays, CreditCard, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import visaLogo from '../../../assets/visa-logo.svg';
import {
  lirePaiementPremium,
  confirmerPaiementPremium,
  creerSessionPaiementPremium,
  type PaiementPremium,
} from '../api/premium.api';
import { chargerAnnoncePartenaire } from '../../annonces/annonces.api';
import './PaiementPremiumPage.css';

const devise = new Intl.NumberFormat('fr-MA', {
  style: 'currency',
  currency: 'MAD',
});

export default function PaiementPremiumPage() {
  const { id } = useParams();
  const location = useLocation();
  const photoAnnonce = typeof location.state?.photoAnnonce === 'string'
    ? location.state.photoAnnonce
    : null;
  return <FormulairePaiement key={id} id={Number(id)} photoAnnonce={photoAnnonce} />;
}

function FormulairePaiement({ id, photoAnnonce }: { id: number; photoAnnonce: string | null }) {
  const [demande, setDemande] = useState<PaiementPremium | null>(null);
  const [simulation, setSimulation] = useState<boolean | null>(null);
  const [erreur, setErreur] = useState('');
  const [erreurPhoto, setErreurPhoto] = useState('');
  const [photo, setPhoto] = useState<string | null>(photoAnnonce);
  const [envoi, setEnvoi] = useState(false);
  const [imageInvalide, setImageInvalide] = useState(false);
  const verrou = useRef(false);

  useEffect(() => {
    setPhoto(photoAnnonce);
    setImageInvalide(false);
    setErreurPhoto('');
  }, [photoAnnonce]);

  useEffect(() => {
    if (!Number.isSafeInteger(id) || id < 1) {
      setErreur('Identifiant de demande invalide.');
      return;
    }

    const controle = new AbortController();

    void (async () => {
      try {
        const resultat = await lirePaiementPremium(id, controle.signal);
        if (controle.signal.aborted) return;
        setDemande(resultat);
        setSimulation(resultat.simulation);

        try {
          const annonce = await chargerAnnoncePartenaire(resultat.annonce_id, controle.signal);
          if (controle.signal.aborted) return;
          setPhoto(annonce.photo_url);
          if (!annonce.photo_url) setErreurPhoto('Aucune photo principale n’est enregistrée pour cette annonce.');
        } catch (cause) {
          if (!controle.signal.aborted) {
            setErreurPhoto(cause instanceof Error ? cause.message : 'La photo de l’annonce est indisponible.');
          }
        }
      } catch {
        if (!controle.signal.aborted) {
          setErreur('Impossible de charger cette demande Premium.');
        }
      }
    })();

    return () => controle.abort();
  }, [id]);

  async function payer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (verrou.current) return;

    const formulaire = new FormData(event.currentTarget);
    const carte = String(formulaire.get('carte') ?? '').replace(/\s/g, '');

    if (carte !== '1234123412341234') {
      setErreur('Utilisez la carte de simulation 1234 1234 1234 1234.');
      return;
    }

    verrou.current = true;
    setEnvoi(true);
    setErreur('');

    try {
      const resultat = await confirmerPaiementPremium(id);
      setDemande(resultat);
    } catch {
      setErreur('Confirmation indisponible. Rechargez la page pour vérifier le statut.');
    } finally {
      verrou.current = false;
      setEnvoi(false);
    }
  }

  async function ouvrirChariPay() {
    if (verrou.current) return;
    verrou.current = true;
    setEnvoi(true);
    setErreur('');

    try {
      window.location.assign(await creerSessionPaiementPremium(id));
    } catch (cause) {
      setErreur(cause instanceof Error ? cause.message : 'Paiement indisponible.');
      verrou.current = false;
      setEnvoi(false);
    }
  }

  const payable = demande?.statut_demande === 'acceptee'
    && ['en_attente', 'autorise'].includes(demande.statut_paiement);

  return (
    <main className="ws-page premium-payment-page">
      <header className="ws-heading premium-payment-hero">
        <div>
          <h1>Paiement du forfait <span>Premium</span></h1>
          <p>{simulation ? 'Paiement simulé, aucun débit réel.' : 'Finalisez votre souscription.'}</p>
        </div>
        <Link className="ws-btn premium-payment-back" to="/partner/annonces">
          <ArrowLeft size={17} aria-hidden="true" /> Retour à mes annonces
        </Link>
      </header>

      {erreur && <p className="ws-error" role="alert">{erreur}</p>}
      {!demande && !erreur && <p role="status">Chargement du forfait…</p>}

      {demande && (
        <div className="ws-checkout premium-payment-checkout">
          <section className="ws-checkout__form premium-payment-form">
            {payable && simulation === false ? (
              <button type="button" className="ws-btn ws-btn--primary" disabled={envoi} onClick={() => void ouvrirChariPay()}>
                {envoi ? 'Ouverture du paiement…' : 'Continuer vers ChariPay'}
              </button>
            ) : payable ? (
              <form onSubmit={payer} autoComplete="off">
                <div className="ws-checkout__heading">
                  <span className="ws-checkout__heading-icon premium-payment-heading-icon"><CreditCard size={24} /></span>
                  <div>
                    <h2>Informations de paiement</h2>
                    <p>Saisissez les informations de votre carte de test.</p>
                  </div>
                </div>

                <fieldset
                  className="ws-checkout__card premium-payment-card"
                  disabled={envoi}
                >
                  <label className="premium-payment-number">
                    Numéro de carte
                    <span className="premium-payment-input">
                      <CreditCard size={18} aria-hidden="true" />
                      <input name="carte" aria-label="Numéro de carte" inputMode="numeric"
                        placeholder="1234 1234 1234 1234" maxLength={19} required />
                      <img src={visaLogo} alt="" />
                    </span>
                  </label>

                  <div className="ws-checkout__card-row premium-payment-card-row">
                    <label>
                      Date d’expiration
                      <span className="premium-payment-input">
                        <CalendarDays size={18} aria-hidden="true" />
                        <input name="date" placeholder="MM / AA" maxLength={5}
                          pattern="(0[1-9]|1[0-2])/[0-9]{2}" required />
                      </span>
                    </label>
                    <label>
                      Code de sécurité
                      <span className="premium-payment-input">
                        <LockKeyhole size={18} aria-hidden="true" />
                        <input name="code" type="password" inputMode="numeric"
                          placeholder="CVC" pattern="[0-9]+" required />
                      </span>
                    </label>
                  </div>

                  <button type="submit" className="ws-btn ws-btn--primary ws-checkout__submit premium-payment-submit">
                    <LockKeyhole size={17} aria-hidden="true" />
                    {envoi ? 'Validation…' : `Payer ${devise.format(Number(demande.montant))}`}
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                  <p className="premium-payment-secure"><ShieldCheck size={16} aria-hidden="true" /> Paiement de test sécurisé</p>
                </fieldset>
              </form>
            ) : (
              <p role="status">
                {demande.statut_paiement === 'confirme'
                  ? `Paiement confirmé · ${demande.reference_paiement ?? demande.reference}`
                  : 'Cette demande ne peut pas être payée.'}
              </p>
            )}
          </section>

          <aside className="ws-checkout__summary premium-payment-summary">
            <div className="premium-payment-product">
              <div className="premium-payment-product-image">
                {photo && !imageInvalide
                  ? <img src={photo} alt={`Photo de ${demande.nom}`} onError={() => {
                    setImageInvalide(true);
                    setErreurPhoto('La photo de cette annonce n’a pas pu être chargée.');
                  }} />
                  : <Sparkles size={25} aria-hidden="true" />}
              </div>
              <div className="premium-payment-product-title">
                <strong>{demande.nom}</strong>
                <small>Demande {demande.reference}</small>
                {erreurPhoto && <small role="status">{erreurPhoto}</small>}
              </div>
            </div>
            <div className="ws-checkout__line">
              <span><CalendarDays size={17} aria-hidden="true" /> Durée de l’offre</span>
              <strong className="premium-payment-duration">{libelleDureePremium(demande.duree_semaines)}</strong>
            </div>
            <div className="ws-checkout__total">
              <span>Prix total</span>
              <strong>{devise.format(Number(demande.montant))}</strong>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
