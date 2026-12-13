import { useState } from 'react';
import { Link } from 'react-router-dom';

const dossiers = [
  { id: 'DEMO-01', motif: 'Matériel rendu incomplet', etat: 'En cours',
    suivi: ['Dossier reçu', 'Le partenaire a transmis des photos du matériel.'] },
  { id: 'DEMO-02', motif: 'Désaccord sur la date de retour', etat: 'Résolue',
    suivi: ['Dossier reçu', 'Le client et le partenaire ont confirmé le retour.'] },
];

const forfaits = [
  { annonce: 'Perceuse Bosch', duree: '2 semaines', montant: 200 },
  { annonce: 'Ponceuse orbitale', duree: '1 semaine', montant: 90 },
];

const commissions = [
  { reference: 'RES-DEMO-01', location: 500, reglee: true },
  { reference: 'RES-DEMO-02', location: 300, reglee: false },
];

const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD' });
const taux = 0.06;
const revenus = forfaits.reduce((total, item) => total + item.montant, 0)
  + commissions.reduce((total, item) => total + (item.reglee ? item.location * taux : 0), 0);

function Entete({ titre }: { titre: string }) {
  return <header className="k-admin-heading"><h1>{titre}</h1><p>Données de démonstration.</p></header>;
}

export function TableauBordAdminPage() {
  return (
    <>
      <Entete titre="Tableau de bord" />
      <div className="k-admin-stats">
        <Link className="k-admin-panel" to="/admin/claims"><strong>{dossiers.filter(item => item.etat === 'En cours').length}</strong><span>Réclamations en cours →</span></Link>
        <Link className="k-admin-panel" to="/admin/premium"><strong>4</strong><span>Demandes Premium en attente →</span></Link>
        <Link className="k-admin-panel" to="/admin/revenus"><strong>{argent.format(revenus)}</strong><span>Revenus encaissés →</span></Link>
      </div>
    </>
  );
}

export function ReclamationsAdminPage() {
  return (
    <>
      <Entete titre="Réclamations" />
      <section className="k-admin-panel">
        <h2>Dossiers et suivi</h2>
        <ul className="k-admin-list">
          {dossiers.map(item => (
            <li key={item.id}>
              <details>
                <summary><strong>{item.id} · {item.motif}</strong> <span className="k-admin-status">{item.etat}</span></summary>
                <ol>{item.suivi.map(etape => <li key={etape}>{etape}</li>)}</ol>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export function RevenusAdminPage() {
  const [section, setSection] = useState<'forfaits' | 'commissions'>('forfaits');
  return (
    <>
      <Entete titre="Revenus" />
      <div className="k-admin-actions" aria-label="Type de revenus">
        <button className="k-admin-button" aria-pressed={section === 'forfaits'} onClick={() => setSection('forfaits')}>Forfaits Premium</button>
        <button className="k-admin-button" aria-pressed={section === 'commissions'} onClick={() => setSection('commissions')}>Commissions</button>
      </div>
      <section className="k-admin-panel">
        {section === 'forfaits' ? (
          <>
            <h2>Forfaits Premium réglés</h2>
            <ul className="k-admin-list">{forfaits.map(item => <li key={item.annonce}>
              <div><h3>{item.annonce}</h3><p>{item.duree}</p></div>
              <strong>{argent.format(item.montant)}</strong>
            </li>)}</ul>
          </>
        ) : (
          <>
            <h2>Commissions sur les locations</h2>
            <p>6 % du montant de la location hors livraison.</p>
            <ul className="k-admin-list">{commissions.map(item => <li key={item.reference}>
              <div><h3>{item.reference}</h3><p>Base de calcul · {argent.format(item.location)}</p></div>
              <div><strong>{argent.format(item.location * taux)}</strong><p>{item.reglee ? 'Réglée' : 'En attente de règlement'}</p></div>
            </li>)}</ul>
          </>
        )}
      </section>
    </>
  );
}
