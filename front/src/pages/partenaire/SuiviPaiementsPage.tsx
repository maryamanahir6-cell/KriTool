import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CreditCard, Eye } from 'lucide-react';
import { requetePartenaire } from '../../features/annonces/annonces.api';
import videoPortefeuille from '../../assets/portefeuille-kritool.mp4';
import './SuiviPaiementsPage.css';

type Paiement = {
  id: number;
  reference_transaction: string | null;
  montant: string | number;
  date_paiement: string | null;
  reservation_id: number;
  reference_reservation: string | null;
  date_debut: string;
  date_fin: string;
  equipement: string;
  client: string;
};

const monnaie = new Intl.NumberFormat('fr-MA', {
  style: 'currency', currency: 'MAD', currencyDisplay: 'code',
});
const dateHeure = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Casablanca',
});
const calendrier = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'UTC' });

export default function SuiviPaiementsPage() {
  const [paiements, setPaiements] = useState<Paiement[]>();
  const [erreur, setErreur] = useState('');
  const [generation, recharger] = useState(0);

  useEffect(() => {
    const controle = new AbortController();
    let enCours = false;
    async function charger() {
      if (enCours || document.hidden) return;
      enCours = true;
      try {
        const reponse = await requetePartenaire<{ data: Paiement[] }>(
          '/partenaire/paiements-locations', { signal: controle.signal },
        );
        if (!Array.isArray(reponse?.data)) throw new Error('Réponse de paiement invalide.');
        if (!controle.signal.aborted) {
          setPaiements(reponse.data);
          setErreur('');
        }
      } catch (e) {
        if (!controle.signal.aborted) setErreur(e instanceof Error ? e.message : 'Chargement impossible.');
      } finally {
        enCours = false;
      }
    }
    void charger();
    const intervalle = window.setInterval(charger, 30000);
    document.addEventListener('visibilitychange', charger);
    return () => {
      controle.abort();
      window.clearInterval(intervalle);
      document.removeEventListener('visibilitychange', charger);
    };
  }, [generation]);

  return <section className="pv-page">
    <header className="pv-hero">
      <nav><Link to="/partner/overview">Espace partenaire</Link> › Paiements</nav>
      <h1>Paiements reçus</h1>
      <p>Retrouvez les règlements de vos clients pour la location de vos équipements.</p>
      <video className="pv-hero-video" src={videoPortefeuille} autoPlay muted loop playsInline aria-hidden="true" />
    </header>
    {erreur && <p role="alert">{erreur} <button onClick={() => recharger(n => n + 1)}>Réessayer</button></p>}
    <div className="pv-table">
      {paiements?.length ? <table aria-label="Paiements de location confirmés">
        <thead><tr>{['Transaction', 'Client', 'Équipement', 'Montant reçu', 'Date du paiement', 'Réservation'].map(titre =>
          <th key={titre} scope="col">{titre}</th>)}</tr></thead>
        <tbody>{paiements.map(p => <tr key={p.id}>
          <td><span className="pv-ref"><CreditCard size={16}/>{p.reference_transaction || 'Paiement n° ' + p.id}</span></td>
          <td>{p.client}</td>
          <td>{p.equipement}<br/><small>{calendrier.format(new Date(p.date_debut))} – {calendrier.format(new Date(p.date_fin))}</small></td>
          <td><span className="pv-badge pv-paye"><CheckCircle2 size={14}/>{monnaie.format(Number(p.montant))}</span></td>
          <td>{p.date_paiement ? dateHeure.format(new Date(p.date_paiement)) : 'Date non renseignée'}</td>
          <td><Link className="pv-ref" to={'/partner/demandes/' + p.reservation_id}><Eye size={15}/>
            {p.reference_reservation || 'RES-' + p.reservation_id}</Link></td>
        </tr>)}</tbody>
      </table> : <p role="status">{paiements ? 'Aucun paiement de location reçu pour le moment.' :
        erreur ? 'Paiements indisponibles.' : 'Chargement des paiements…'}</p>}
    </div>
  </section>;
}
