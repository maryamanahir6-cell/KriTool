import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "../components/layout/DashboardLayout";
import AjouterAnnonce from "../components/partner/AjouterAnnonce";
import MesAnnoncesPage from "../pages/partenaire/MesAnnoncesPage";
import ModifierAnnoncePage from "../pages/partenaire/ModifierAnnoncePage";
import {
  ClaimsPage, ClientProfilePage, MessagesPage,
  PartnerOverview, RentalPage, RentalsPage, ReviewsPage, SettingsPage,
  WorkspaceNotFound,
} from "../features/workspace/WorkspacePages";
import DemandesRecuesPage from "../pages/partenaire/DemandesRecuesPage";
import DetailDemandePage from "../pages/partenaire/DetailDemandePage";
import FicheClientPage from "../pages/partenaire/FicheClientPage";
import { workspacePreview } from "../features/workspace/demoConfig";
import Notifications from "../pages/client/Notifications";

export default function PartnerRoutes({ location, returnTo, profile }) {
  return (
    <Routes location={location}>
      <Route path="/partner" element={<DashboardLayout role="partner" returnTo={returnTo} profile={profile} />}>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<PartnerOverview />} />
        <Route path="ajouter-annonce" element={<AjouterAnnonce />} />
        <Route path="annonces" element={<MesAnnoncesPage />} />
        <Route path="annonces/:listingId/modifier" element={<ModifierAnnoncePage />} />
        <Route path="demandes" element={workspacePreview ? <RentalsPage section="requests" /> : <DemandesRecuesPage />} />
        <Route path="demandes/:rentalId" element={workspacePreview ? <RentalPage /> : <DetailDemandePage />} />
        <Route path="demandes/:rentalId/client" element={workspacePreview ? <ClientProfilePage /> : <FicheClientPage />} />
        <Route path="active-rentals" element={<Navigate to="/partner/demandes?statut=en_cours" replace />} />
        <Route path="history" element={<RentalsPage section="history" />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="reviews" element={<ReviewsPage />} />
        <Route path="claims" element={<ClaimsPage />} />
        <Route path="premium" element={<Navigate to="/partner/annonces" replace />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<WorkspaceNotFound />} />
      </Route>
    </Routes>
  );
}
