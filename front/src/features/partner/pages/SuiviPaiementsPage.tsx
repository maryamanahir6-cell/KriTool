import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarDays, CheckCircle2, CreditCard, Eye, Hourglass, TrendingUp, Wallet } from 'lucide-react';
import { requetePartenaire } from '../../annonces/annonces.api';
import { dateDemande } from '../../reservations/InterfaceDemandes';
import BannierePaiements from '../../workspace/components/BannierePaiements';

type PaiementLocation = {
  id: number;
  reference_transaction: string | null;
  montant: number | string;
  montant_partenaire: number | string;
  commission_plateforme: number | string;
  date_paiement: string | null;
  reservation_id: number;
  reference_reservation: string | null;
  date_debut: string;
  date_fin: string;
  equipement: string;
  client: string;
};


type Onglet = 'attente' | 'recus' | 'impayes';
type Reservation = { id: number; equipement: string; client: string; date_debut: string; date_fin: string; reste_a_payer: number | string };
type PagePaiements = { data: (PaiementLocation | Reservation)[]; current_page: number; last_page: number; total: number };
const devise = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });

const onglets = [
  { id: 'attente', label: 'En attente', Icon: Hourglass, info: 'Locations dont le retour reste à effectuer et dont le paiement est incomplet.' },
  { id: 'recus', label: 'Reçus', Icon: CheckCircle2, info: 'Paiements confirmés pour vos locations.' },
  { id: 'impayes', label: 'Impayés', Icon: AlertCircle, info: 'Locations terminées, retournées ou arrivées à échéance, avec un montant restant à payer.' },
] as const;

export default function SuiviPaiementsPage() {
  const [bilan, setBilan] = useState<{ disponible: number; total_gagne: number } | null>(null);
  const [erreurBilan, setErreurBilan] = useState(false);
  const [onglet, setOnglet] = useState<Onglet>('recus');
  const [page, setPage] = useState(1);
  const [resultats, setResultats] = useState<PagePaiements | null>(null);
  const [erreur, setErreur] = useState(false);
  const [essai, setEssai] = useState(0);
  const [detail, setDetail] = useState<PaiementLocation | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const rafraichir = () => {
      if (!document.hidden) setEssai(valeur => valeur + 1);
    };
    const intervalle = window.setInterval(rafraichir, 30_000);
    document.addEventListener('visibilitychange', rafraichir);
    return () => {
      window.clearInterval(intervalle);
      document.removeEventListener('visibilitychange', rafraichir);
    };
  }, []);

  useEffect(() => {
    const controle = new AbortController();
    requetePartenaire<{ disponible: number; total_gagne: number }>('/partenaire/versements', { signal: controle.signal })
      .then(resume => { if (!controle.signal.aborted) { setBilan(resume); setErreurBilan(false); } })
      .catch(() => { if (!controle.signal.aborted) setErreurBilan(true); });
    return () => controle.abort();
  }, [essai]);

  useEffect(() => {
    const controle = new AbortController();
    const params = new URLSearchParams({ filtre: onglet, page: String(page) });
    requetePartenaire<PagePaiements>('/partenaire/paiements-locations?' + params, { signal: controle.signal })
      .then(reponse => {
        if (controle.signal.aborted) return;
        if (!Array.isArray(reponse?.data)) { setErreur(true); return; }
        if (page > reponse.last_page) { setPage(reponse.last_page); return; }
        setErreur(false);
        setResultats(reponse);
      })
      .catch(() => { if (!controle.signal.aborted) setErreur(true); });
    return () => controle.abort();
  }, [onglet, page, essai]);

  useEffect(() => {
    if (detail && !dialog.current?.open) dialog.current?.showModal();
    if (!detail && dialog.current?.open) dialog.current.close();
  }, [detail]);

  function charger(nouvelOnglet: Onglet, nouvellePage: number) {
    if (nouvelOnglet === onglet && nouvellePage === page) return;
    setResultats(null);
    setErreur(false);
    setOnglet(nouvelOnglet);
    setPage(nouvellePage);
  }

  function reessayer() {
    setErreur(false);
    setErreurBilan(false);
    setEssai(valeur => valeur + 1);
  }

  return (
    <section className="pv-page" aria-labelledby="pv-title">
      <BannierePaiements id="pv-title" espace="Espace partenaire" destination="/partner/overview"
        titre="Paiements reçus" description="Votre part correspond à 94 % du prix de location. Les frais de livraison vous reviennent intégralement." />
      <div className="pv-kpis">
        <article className="pv-kpi-card">
          <i className="pv-kpi-card__icon pv-kpi-card__icon--blue" aria-hidden="true"><Wallet size={23} /></i>
          <div className="pv-kpi-card__value"><span>Solde disponible</span><strong>{bilan ? devise.format(bilan.disponible / 100) : '—'}</strong></div>
        </article>
        <article className="pv-kpi-card">
          <i className="pv-kpi-card__icon pv-kpi-card__icon--orange" aria-hidden="true"><CalendarDays size={23} /></i>
          <div className="pv-kpi-card__value"><span>Total gagné</span><strong>{bilan ? devise.format(bilan.total_gagne / 100) : '—'}</strong></div>
          <TrendingUp className="pv-kpi-card__chart" size={42} aria-hidden="true" />
        </article>
      </div>
      {erreurBilan && <p className="pv-error" role="alert">Impossible de charger le bilan. <button type="button" onClick={reessayer}>Réessayer</button></p>}
      <div className="pv-tabs" role="group" aria-label="Filtrer les paiements">
        {onglets.map(({ id, label, Icon }) => (
          <button type="button" key={id} aria-pressed={onglet === id} onClick={() => charger(id, 1)}>
            <Icon size={17} aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      <p className="pv-filter-info">{onglets.find(item => item.id === onglet)?.info}</p>
      <div className="pv-table pv-location-table">
        {erreur ? <p className="pv-error" role="alert">Impossible de charger les paiements. <button type="button" onClick={reessayer}>Réessayer</button></p>
          : !resultats?.data.length ? <p className="pv-empty" role="status">{resultats ? 'Aucune location dans ce filtre.' : 'Chargement des paiements…'}</p>
          : <table aria-label="Paiements des locations">
            <thead><tr><th scope="col">Équipement et client</th><th scope="col">Période</th><th scope="col">{onglet === 'recus' ? 'Votre part' : 'Reste à payer'}</th><th scope="col">Statut</th><th scope="col">Actions</th></tr></thead>
            <tbody>{resultats.data.map(item => {
              const paiement = 'reservation_id' in item ? item : null;
              const reservation = 'reste_a_payer' in item ? item : null;
              const statut = paiement ? 'Payé' : onglet === 'attente' ? 'En attente' : 'Impayé';
              return <tr key={item.id}>
                <td><span className="pv-ref"><CreditCard size={16} aria-hidden="true" />{item.equipement}</span><small>RES-{paiement?.reservation_id ?? item.id} · {item.client}</small></td>
                <td data-label="Période">{dateDemande(item.date_debut)} – {dateDemande(item.date_fin)}</td>
                <td className="pv-amount" data-label="Montant">{devise.format(Number(paiement?.montant_partenaire ?? reservation?.reste_a_payer ?? 0))}</td>
                <td><span className={'pv-badge pv-' + (paiement ? 'paye' : onglet === 'attente' ? 'en_attente' : 'rejete')}>{statut}</span></td>
                <td>{paiement ? <button type="button" className="pv-details" onClick={() => setDetail(paiement)}><Eye size={15} aria-hidden="true" /> Voir le paiement</button>
                  : <Link className="pv-details" to={'/partner/demandes/' + item.id}><Eye size={15} aria-hidden="true" /> Voir la réservation</Link>}</td>
              </tr>;
            })}</tbody>
          </table>}
      </div>
      {resultats && resultats.total > 0 && (
        <nav className="pv-pagination" aria-label="Pages des paiements">
          <span>{resultats.total} résultat(s) · Page {page} sur {resultats.last_page}</span>
          <button className="pv-details" type="button" disabled={page <= 1} onClick={() => charger(onglet, page - 1)}>Précédent</button>
          <button className="pv-details" type="button" disabled={page >= resultats.last_page} onClick={() => charger(onglet, page + 1)}>Suivant</button>
        </nav>
      )}
      <dialog className="pv-dialog" ref={dialog} aria-labelledby="pv-dialog-title" onClose={() => setDetail(null)}>
        {detail && <div>
          <header><h2 id="pv-dialog-title">Détails du paiement</h2><button type="button" className="pv-dialog__close" aria-label="Fermer" onClick={() => setDetail(null)}>×</button></header>
          <p className="pv-dialog__reference">{detail.reference_transaction || 'Paiement #' + detail.id}</p>
          <dl>
            <div><dt>Payé par le client</dt><dd>{devise.format(Number(detail.montant))}</dd></div>
            <div><dt>Commission plateforme (6 %)</dt><dd>{devise.format(Number(detail.commission_plateforme))}</dd></div>
            <div><dt>Votre part</dt><dd>{devise.format(Number(detail.montant_partenaire))}</dd></div>
            <div><dt>Date</dt><dd>{detail.date_paiement ? dateDemande(detail.date_paiement) : '—'}</dd></div>
            <div><dt>Client</dt><dd>{detail.client}</dd></div>
            <div><dt>Équipement</dt><dd>{detail.equipement}</dd></div>
            <div><dt>Réservation</dt><dd>{detail.reference_reservation || 'RES-' + detail.reservation_id}</dd></div>
          </dl>
          <footer><button type="button" className="pv-confirm" onClick={() => setDetail(null)}>Fermer</button></footer>
        </div>}
      </dialog>
    </section>
  );
}
