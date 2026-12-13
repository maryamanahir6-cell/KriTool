import { useState } from 'react';
import { Link } from 'react-router-dom';
import { History, CalendarDays, Clock3, Wrench, UserRound, Coins, CircleCheck, Ellipsis, Eye, Package } from 'lucide-react';
import { listerDemandes } from '../../features/reservations/demandesPartenaire.api';
import { dateDemande, EtatChargement, montantDemande, useChargement } from '../../features/reservations/InterfaceDemandes';
import './HistoriquePartenairePage.css';

async function chargerHistorique(_id: string, signal: AbortSignal) {
  const demandes = await listerDemandes(signal);
  return demandes.filter(d => d.statut === 'terminee')
    .sort((a, b) => b.date_fin.localeCompare(a.date_fin) || b.id - a.id);
}

function Miniature({ url }: { url?: string | null }) {
  const [echec, setEchec] = useState(false);
  return <span className="hist-photo">{url && !echec
    ? <img src={url} alt="" loading="lazy" onError={() => setEchec(true)} />
    : <Package size={18} aria-hidden="true" />}</span>;
}

const colonnes = [
  { titre: 'Équipement', Icone: Wrench }, { titre: 'Client', Icone: UserRound },
  { titre: 'Période', Icone: CalendarDays }, { titre: 'Montant', Icone: Coins },
  { titre: 'Statut', Icone: CircleCheck }, { titre: 'Actions', Icone: Ellipsis },
];

export default function HistoriquePartenairePage() {
  const { data, erreur, reessayer } = useChargement(chargerHistorique);
  return <div className="ws-page hist-page">
    <header className="hist-banner">
      <History className="hist-history" aria-hidden="true" />
      <div><h1>Historique</h1><p>Retrouvez vos locations terminées et consultez leur dossier.</p></div>
      <span className="hist-calendar" aria-hidden="true"><CalendarDays /><Clock3 /></span>
    </header>
    {!data ? <EtatChargement erreur={erreur} reessayer={reessayer} /> :
      <section className="hist-panel" aria-labelledby="hist-title">
        <header className="hist-heading"><CalendarDays size={17} aria-hidden="true" />
          <h2 id="hist-title">Locations terminées</h2><span>{data.length} location{data.length > 1 ? 's' : ''}</span>
        </header>
        {!data.length ? <p className="ws-empty">Aucune location terminée.</p> :
          <div className="hist-scroll" tabIndex={0} role="region" aria-labelledby="hist-title">
            <table><thead><tr>{colonnes.map(({ titre, Icone }) =>
              <th scope="col" key={titre}><span><Icone size={14} aria-hidden="true" />{titre}</span></th>)}</tr></thead>
              <tbody>{data.map(d => <tr key={d.id}>
                <th scope="row"><div className="hist-equipment">
                  <Miniature key={d.photo_url} url={d.photo_url} />
                  <div><strong>{d.equipement_nom}</strong><small>{d.reference}</small></div>
                </div></th>
                <td>{d.client_surnom}</td>
                <td>Du {dateDemande(d.date_debut)}<br />au {dateDemande(d.date_fin)}</td>
                <td className="hist-amount">{d.montant_total == null ? '—' : montantDemande(d.montant_total)}</td>
                <td><span className="hist-status"><CircleCheck size={13} aria-hidden="true" />Terminée</span></td>
                <td><Link className="hist-link" to={`/partner/demandes/${d.id}`} aria-label={`Voir les détails de ${d.reference}`}>
                  <Eye size={14} aria-hidden="true" />Voir détails</Link></td>
              </tr>)}</tbody>
            </table>
          </div>}
      </section>}
  </div>;
}
