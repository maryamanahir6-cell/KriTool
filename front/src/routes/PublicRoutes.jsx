import { lazy } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import Layout from "../layouts/Layout";

const Home = lazy(() => import("../features/public/pages/Home"));
const ExplorerPage = lazy(() => import("../features/public/pages/ExplorerPage"));
const EquipmentCategories = lazy(() => import("../features/catalogue/components/EquipmentCategories"));
const FicheObjetPage = lazy(() => import("../features/public/pages/FicheObjetPage"));
const BecomePartnerPage = lazy(() => import("../features/public/pages/BecomePartnerPage"));
const FaqPage = lazy(() => import("../features/public/pages/FaqPage"));
const EvaluationPage = lazy(() => import("../features/public/pages/EvaluationPage"));

const ContactPage = lazy(() => import("../features/public/pages/ContactPage"));

const helpSteps = [
  ["Trouvez un outil", "Comparez les annonces par ville et catégorie sur Explorer."],
  ["Consultez l’annonce", "Vérifiez l’équipement, le prix et les conditions du partenaire."],
  ["Préparez votre location", "Les modalités de remise, de retour et de caution se conviennent avec le partenaire."],
];

function HowItWorks() {
  return <section className="kt-section kt-container">
    <h1>Comment ça marche</h1>
    <ol>{helpSteps.map(([title, description]) => <li key={title}><h2>{title}</h2><p>{description}</p></li>)}</ol>
    <Link className="kt-button kt-button-orange" to="/explorer">Explorer les équipements</Link>
  </section>;
}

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
        <Route path="/commentCaMarche" element={<HowItWorks />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/devenirPartenaire" element={<BecomePartnerPage />} />
        <Route path="/devenirClient" element={<BecomePartnerPage targetRole="client" />} />
        <Route path="/devenirPartenir" element={<Navigate to="/devenirPartenaire" replace />} />
        <Route path="/equipement/:id" element={<FicheObjetPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
