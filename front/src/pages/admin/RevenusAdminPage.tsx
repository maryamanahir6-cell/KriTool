import { useState } from 'react';
import { argent, commissions, forfaits, taux } from '../../features/administration/admin.demo';

export default function RevenusAdminPage() {
  const [section, setSection] = useState<'forfaits' | 'commissions'>('forfaits');
  return (
    <>
      <header className="k-admin-heading"><h1>Revenus</h1><p>Données de démonstration.</p></header>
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
