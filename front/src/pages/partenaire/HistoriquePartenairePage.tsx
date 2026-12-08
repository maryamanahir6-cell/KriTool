import { Link } from 'react-router-dom';
import { listerDemandes } from '../../features/reservations/demandesPartenaire.api';
import {
  dateDemande,
  EnteteDemandes,
  EtatChargement,
  montantDemande,
  useChargement,
} from '../../features/reservations/InterfaceDemandes';

async function chargerHistorique(_id: string, signal: AbortSignal) {
  const demandes = await listerDemandes(signal);
  return demandes
    .filter(demande => demande.statut === 'terminee')
    .sort((a, b) => b.date_fin.localeCompare(a.date_fin) || b.id - a.id);
}

export default function HistoriquePartenairePage() {
  const { data, erreur, reessayer } = useChargement(chargerHistorique);

  return (
    <div className="ws-page">
      <EnteteDemandes titre="Historique" />

      {!data ? (
        <EtatChargement erreur={erreur} reessayer={reessayer} />
      ) : (
        <section className="ws-panel">
          <header className="ws-panel-heading"><h2>Locations terminées</h2></header>
          {data.length === 0 ? (
            <p className="ws-empty">Aucune location terminée.</p>
          ) : (
            <div className="ws-table">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Équipement</th>
                    <th scope="col">Client</th>
                    <th scope="col">Période</th>
                    <th scope="col">Montant</th>
                    <th scope="col">Dossier</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map(demande => (
                    <tr key={demande.id}>
                      <td>
                        <strong>{demande.equipement_nom}</strong>
                        <small>{demande.reference}</small>
                      </td>
                      <td>{demande.client_surnom}</td>
                      <td>Du {dateDemande(demande.date_debut)} au {dateDemande(demande.date_fin)}</td>
                      <td>
                        {demande.montant_total == null
                          ? '—'
                          : montantDemande(demande.montant_total)}
                      </td>
                      <td>
                        <Link className="ws-inline" to={`/partner/demandes/${demande.id}`}>
                          Consulter
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
