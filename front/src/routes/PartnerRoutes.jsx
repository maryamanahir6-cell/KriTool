
import { Navigate, Route, Routes } from "react-router-dom";
import AjouterAnnonce from "../components/partner/AjouterAnnonce";
import TableauBordPartenairePage from "../pages/partenaire/TableauBordPartenairePage";

export default function PartnerRoutes({ location }) {
  return (
    <Routes location={location}>
      <Route
        path="/partner"
        element={<TableauBordPartenairePage />} />

      <Route
        path="/partner/ajouter-annonce"
        element={<AjouterAnnonce />}
      />

      <Route
        path="/partner/*"
        element={
          <main>
            <h1>Page partenaire introuvable</h1>
          </main>
        }
      />
    </Routes>
  );
}
