import { lazy, Suspense } from "react";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import Layout from "../components/layout/Layout";

const Home = lazy(() => import("../pages/Home"));
const Hero = lazy(() => import("../components/Hero"));
const EquipmentCategories = lazy(() => import("../components/EquipmentCategories"));

function PageLoading() {
  return <p className="kt-container" role="status">Chargement de la page…</p>;
}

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

function BecomePartner() {
  return <section className="kt-section kt-container">
    <h1>Devenir partenaire</h1>
    <p>Proposez vos outils à la location et retrouvez vos annonces et vos demandes dans votre espace partenaire.</p>
    <Link className="kt-button kt-button-orange" to="/inscription" state={{ authBackground: "/devenirPartenaire" }}>
      S’inscrire comme partenaire
    </Link>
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
      <Route element={<Layout authOpen={authOpen} workspaceOpen={workspaceOpen} onCloseWorkspace={onCloseWorkspace} />}>
        <Route index element={<Suspense fallback={<PageLoading />}><Home /></Suspense>} />
        <Route path="/explorer" element={<Suspense fallback={<PageLoading />}><Hero key="explorer" explorer /></Suspense>} />
        <Route path="/categories" element={<Suspense fallback={<PageLoading />}><EquipmentCategories standalone /></Suspense>} />
        <Route path="/commentCaMarche" element={<HowItWorks />} />
        <Route path="/devenirPartenaire" element={<BecomePartner />} />
        <Route path="/devenirPartenir" element={<Navigate to="/devenirPartenaire" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
