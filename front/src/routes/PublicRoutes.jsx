import { Link, Navigate, Route, Routes } from "react-router-dom";
import Layout from "../layouts/Layout";
import Home from "../features/public/pages/Home";
import ExplorerPage from "../features/public/pages/ExplorerPage";
import EquipmentCategories from "../features/catalogue/components/EquipmentCategories";
import FicheObjetPage from "../features/public/pages/FicheObjetPage";
import BecomePartnerPage from "../features/public/pages/BecomePartnerPage";
import FaqPage from "../features/public/pages/FaqPage";
import EvaluationPage from "../features/public/pages/EvaluationPage";

function NotFound() {
  return <section className="kt-section kt-container">
    <h1>Page introuvable</h1>
    <p>L’adresse demandée ne correspond à aucune page.</p>
    <Link className="kt-button kt-button-orange" to="/">Retour à l’accueil</Link>
  </section>;
}

export default function PublicRoutes({ location, authOpen, workspaceOpen, onCloseWorkspace }) {
  return (
    <Routes location={location}>
      <Route path="/evaluation/:token" element={<EvaluationPage />} />
      <Route element={<Layout authOpen={authOpen} workspaceOpen={workspaceOpen} onCloseWorkspace={onCloseWorkspace} />}>
        <Route index element={<Home />} />
        <Route path="/explorer" element={<ExplorerPage />} />
        <Route path="/categories" element={<EquipmentCategories standalone />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/devenirPartenaire" element={<BecomePartnerPage />} />
        <Route path="/devenirPartenir" element={<Navigate to="/devenirPartenaire" replace />} />
        <Route path="/equipement/:id" element={<FicheObjetPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
