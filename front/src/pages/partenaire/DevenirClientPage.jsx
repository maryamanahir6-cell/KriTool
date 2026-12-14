import { useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { clearOnce } from "../../api/once";
import { requetePartenaire } from "../../features/annonces/annonces.api";
import "../../features/public/pages/BecomePartnerPage.css";

export default function DevenirClientPage({ profile }) {
  const navigate = useNavigate();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const verrou = useRef(false);
  if (profile?.role === "client" || profile?.roles?.includes("client")) {
    return <Navigate to="/dashboard/overview" replace />;
  }

  async function activer(event) {
    event.preventDefault();
    if (verrou.current) return;
    verrou.current = true;
    setEnCours(true);
    setErreur("");
    try {
      await requetePartenaire("/profile/client", { method: "PATCH" });
      clearOnce();
      navigate("/dashboard/overview", { replace: true });
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Impossible d’activer l’espace client.");
    } finally {
      verrou.current = false;
      setEnCours(false);
    }
  }

  return <section className="ws-page">
    <header className="ws-heading"><div>
      <h1>Devenir client</h1>
      <p>Louez des équipements avec votre compte partenaire KriTool.</p>
    </div></header>
    <form onSubmit={activer} className="ws-panel kt-partner-activation__form">
      <h2>Votre compte</h2>
      <div className="kt-partner-activation__grid">
        {[
          ["Nom", [profile?.prenom, profile?.nom].filter(Boolean).join(" ") || profile?.name],
          ["Surnom", profile?.surnom], ["E-mail", profile?.email],
          ["Téléphone", profile?.telephone], ["Ville", profile?.ville], ["Adresse", profile?.adresse],
        ].filter(([, valeur]) => valeur).map(([label, valeur]) => (
          <label key={label}>{label}<input value={valeur} readOnly /></label>
        ))}
      </div>
      <p>Vos deux espaces utiliseront le même e-mail et les coordonnées de ce compte.</p>
      {erreur && <p role="alert" className="ws-error">{erreur}</p>}
      <div className="ws-actions">
        <button type="submit" className="ws-btn ws-btn--primary" disabled={enCours}>
          {enCours ? "Activation en cours…" : "Activer mon espace client"} <ArrowRight size={16} />
        </button>
        <Link className="ws-btn" to="/partner/overview">Retour au tableau de bord</Link>
      </div>
    </form>
  </section>;
}
