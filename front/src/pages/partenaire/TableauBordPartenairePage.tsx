import { Link } from 'react-router-dom';
import { useLogout } from "../../hooks/useLogout";

export default function TableauBordPartenairePage() {
    const { logout, busy, error } = useLogout();
  return (
    <main className="kt-section kt-container">
      <h1>Espace partenaire</h1>
      <p>Ajoutez un équipement à proposer à la location.</p>

      <Link
        to="/partner/ajouter-annonce"
        className="kt-button kt-button-orange"
      >
        Ajouter un équipement
      </Link>
      <button type="button" onClick={logout} disabled={busy}>
  {busy ? "Déconnexion…" : "Se déconnecter"}
</button>

{error && <p role="alert">{error}</p>}
    </main>
  );
}