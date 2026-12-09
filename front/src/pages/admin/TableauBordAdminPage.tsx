import { Link } from 'react-router-dom';
import { argent, dossiers, revenus } from '../../features/administration/admin.demo';

export default function TableauBordAdminPage() {
  return (
    <>
      <header className="k-admin-heading"><h1>Tableau de bord</h1><p>Données de démonstration.</p></header>
      <div className="k-admin-stats">
        <Link className="k-admin-panel" to="/admin/claims"><strong>{dossiers.filter(item => item.etat === 'En cours').length}</strong><span>Réclamations en cours →</span></Link>
        <Link className="k-admin-panel" to="/admin/premium"><strong>4</strong><span>Demandes Premium en attente →</span></Link>
        <Link className="k-admin-panel" to="/admin/revenus"><strong>{argent.format(revenus)}</strong><span>Revenus encaissés →</span></Link>
      </div>
    </>
  );
}
