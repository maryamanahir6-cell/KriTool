import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CreditCard, Sparkles } from 'lucide-react';
import { confirmerPaiementPremium, lirePaiementPremium, type PaiementPremium } from '../../features/premium/premium.api';

const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });

export default function PaiementPremiumPage() {
  const { id } = useParams();
  return <Paiement key={id} id={Number(id)} />;
}

function Paiement({ id }: { id: number }) {
  const [demande, setDemande] = useState<PaiementPremium | null>(null);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const verrou = useRef(false);

  useEffect(() => {
    if (!Number.isSafeInteger(id) || id < 1) { setErreur('Demande invalide.'); return; }
    const controle = new AbortController();
    lirePaiementPremium(id, controle.signal).then(d => {
      if (!controle.signal.aborted) setDemande(d);
    }).catch(() => {
      if (!controle.signal.aborted) setErreur('Demande inaccessible. Vérifiez votre session ou revenez à vos annonces.');
    });
    return () => controle.abort();
  }, [id]);

  async function valider(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (verrou.current) return;
    const champs = new FormData(event.currentTarget);
    if (String(champs.get('carte')).replace(/\s/g, '') !== '1234123412341234') {
      setErreur('Carte de test refusée. Utilisez 1234 1234 1234 1234.');
      return;
    }
    verrou.current = true;
    setEnvoi(true);
    setErreur('');
    try {
      setDemande(await confirmerPaiementPremium(id));
    } catch {
      setErreur('Confirmation indisponible. Rechargez la page pour vérifier le statut.');
    } finally {
      verrou.current = false;
      setEnvoi(false);
    }
  }

  const montant = demande ? argent.format(Number(demande.montant)) : '';
  const payable = demande?.statut_demande === 'acceptee' && ['autorise', 'en_attente'].includes(demande.statut_paiement);
  return <main className="ws-page">
    <header className="ws-heading"><div><h1>Paiement du forfait Premium</h1>
      <p>Paiement simulé · Aucun débit réel.</p></div></header>
    {erreur && <p role="alert" className="ws-error">{erreur}</p>}
    {!demande && !erreur && <p role="status">Chargement du forfait…</p>}
    {demande && <div className="ws-checkout">
      <section className="ws-checkout__form">
        {payable ? <form onSubmit={valider} autoComplete="off">
          <div className="ws-checkout__heading"><span className="ws-checkout__heading-icon"><CreditCard /></span>
            <div><h2>Informations de paiement</h2><p>Carte de test : 1234 1234 1234 1234</p></div></div>
          <fieldset disabled={envoi} className="ws-checkout__card" style={{ border: 0, padding: 0 }}>
            <label>Numéro de carte de test<input name="carte" inputMode="numeric" maxLength={19} placeholder="1234 1234 1234 1234" required /></label>
            <div className="ws-checkout__card-row">
              <label>Date (MM/AA)<input name="date" pattern="(0[1-9]|1[0-2])/[0-9]{2}" title="Par exemple 10/05" placeholder="10/05" maxLength={5} required /></label>
              <label>Code de test<input name="code" type="password" inputMode="numeric" pattern="[0-9]+" placeholder="Ex. 123" required /></label>
            </div>
            <button className="ws-btn ws-btn--primary" type="submit">{envoi ? 'Validation…' : 'Simuler le paiement de ' + montant}</button>
          </fieldset>
        </form> : <p role="status">{demande.statut_paiement === 'confirme'
          ? 'Paiement déjà confirmé · ' + (demande.reference_paiement ?? demande.reference)
          : 'Cette demande ne peut pas être payée.'}</p>}
      </section>
      <aside className="ws-checkout__summary"><div className="ws-checkout__product"><Sparkles /><div><strong>{demande.nom}</strong><small>{demande.reference}</small></div></div>
        <div className="ws-checkout__line"><span>Forfait Premium</span><strong>{demande.duree_semaines} semaine(s)</strong></div>
        <div className="ws-checkout__total"><span>Total</span><strong>{montant}</strong></div>
      </aside>
    </div>}
    <Link className="ws-btn" to="/partner/annonces">Retour à mes annonces</Link>
  </main>;
}
