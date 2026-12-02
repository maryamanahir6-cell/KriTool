
import { Navigate, Route, Routes } from "react-router-dom";
import AjouterAnnonce from "../components/partner/AjouterAnnonce";

export default function PartnerRoutes({ location }) {
  return (
    <Routes location={location}>
      <Route
        path="/partner"
        element={<Navigate to="/partner/ajouter-annonce" replace />}
      />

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
