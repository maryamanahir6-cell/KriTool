import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listerDemandes } from '../../features/reservations/demandesPartenaire.api';
import {
  CompteAReboursDemande,
  dateDemande,
  montantDemande,
  EnteteDemandes,
  EtatChargement,
  statutLibelles,
  Statut,
  useChargement,
} from '../../features/reservations/InterfaceDemandes';

const chargerListe = (_id: string, signal: AbortSignal) => listerDemandes(signal);

export default function DemandesRecuesPage() {
  const [params, setParams] = useSearchParams();
  const [expirees, setExpirees] = useState<Set<number>>(new Set());
  const statut = params.get('statut') ?? '';
  const filtre = Object.hasOwn(statutLibelles, statut) ? statut : 'toutes';

  function changerFiltre(value: string) {
    const suivant = new URLSearchParams(params);
    if (value === 'toutes') suivant.delete('statut');
    else suivant.set('statut', value);
    setParams(suivant, { replace: true });
  }
  const { data, erreur, reessayer } = useChargement(chargerListe);
  const marquerExpiree = useCallback((id: number) => {
    setExpirees(precedentes => {
      if (precedentes.has(id)) return precedentes;
      const suivantes = new Set(precedentes);
      suivantes.add(id);
      return suivantes;
    });
  }, []);
  const demandes = data?.filter(item =>
    !expirees.has(item.id)
    && (filtre === 'toutes' || item.statut === filtre)
  ) ?? [];

  return <div className="ws-page">
    <EnteteDemandes titre="Demandes reçues" description="Consultez et traitez les demandes pour vos équipements." />
    {!data ? <EtatChargement erreur={erreur} reessayer={reessayer} /> : <>
      <section className="ws-panel">
        <div className="ws-panel-heading demande-liste-entete">
          <label className="ws-filter">Statut
            <select value={filtre} onChange={event => changerFiltre(event.target.value)}>
              <option value="toutes">Toutes</option>
              {Object.entries(statutLibelles).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <span role="status">{demandes.length} demande(s)</span>
        </div>
        {demandes.length === 0 && <p className="ws-empty">Aucune demande pour ce filtre.</p>}
      </section>
      <ul className="demandes-cartes">
        {demandes.map(item => <li key={item.id} className="ws-panel demande-carte">
          <p><Statut value={item.statut} /></p>
          <h2>{item.equipement_nom}</h2>
          <p>{item.reference} · {item.client_surnom}</p>
          <p>Du {dateDemande(item.date_debut)} au {dateDemande(item.date_fin)}</p>
          <p>Quantité demandée · {item.quantite ?? '—'}</p>
          <p>Total à payer · {item.montant_total == null ? '—' : montantDemande(item.montant_total)}</p>
          {item.statut === 'en_attente' && item.date_limite_reponse && (
            <CompteAReboursDemande
              dateLimite={item.date_limite_reponse}
              onExpire={() => marquerExpiree(item.id)}
            />
          )}
          <Link className="ws-btn" to={`/partner/demandes/${item.id}`} aria-label={`Ouvrir la demande ${item.reference}`}>
            Ouvrir la demande
          </Link>
        </li>)}
      </ul>
    </>}
  </div>;
}
