import DevenirClientPage from "../features/partner/pages/DevenirClientPage";
import SuiviPaiementsPage from "../features/partner/pages/SuiviPaiementsPage";
import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "../layouts/DashboardLayout";
import AjouterAnnonce from "../features/partner/pages/AjouterAnnonce";
import MesAnnoncesPage from "../features/partner/pages/MesAnnoncesPage";
import ModifierAnnoncePage from "../features/partner/pages/ModifierAnnoncePage";
import PaiementPremiumPage from "../features/partner/pages/PaiementPremiumPage";
import {
  ClaimsPage, ClientProfilePage,
  RentalPage, RentalsPage,
  WorkspaceNotFound,
} from "../features/workspace/WorkspacePages";
import TableauBordPartenairePage from "../features/partner/pages/TableauBordPartenairePage";
import DemandesRecuesPage from "../features/partner/pages/DemandesRecuesPage";
import DetailDemandePage from "../features/partner/pages/DetailDemandePage";
import HistoriquePartenairePage from "../features/partner/pages/HistoriquePartenairePage";
import ProfilPartenairePage from "../features/partner/pages/ProfilPartenairePage";
import FicheClientPage from "../features/partner/pages/FicheClientPage";
import { workspacePreview } from "../features/workspace/demoConfig";
import NotificationsPartenairePage from "../features/partner/pages/NotificationsPartenairePage";
import ReclamationsPage from "../features/account/pages/ReclamationsPage";

export default function PartnerRoutes({ location, returnTo, profile }) {
  return (
    <Routes location={location}>
      <Route path="/partner" element={<DashboardLayout role="partner" returnTo={returnTo} profile={profile} />}>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="devenir-client" element={<DevenirClientPage profile={profile} />} />
        <Route path="overview" element={<TableauBordPartenairePage />} />
        <Route path="ajouter-annonce" element={<AjouterAnnonce />} />
        <Route path="annonces" element={<MesAnnoncesPage />} />
        <Route path="annonces/:listingId/modifier" element={<ModifierAnnoncePage />} />
        <Route path="demandes" element={workspacePreview ? <RentalsPage section="requests" /> : <DemandesRecuesPage />} />
        <Route path="demandes/:rentalId" element={workspacePreview ? <RentalPage /> : <DetailDemandePage />} />
        <Route path="demandes/:rentalId/client" element={workspacePreview ? <ClientProfilePage /> : <FicheClientPage />} />
        <Route path="active-rentals" element={<Navigate to="/partner/demandes?statut=en_cours" replace />} />
        <Route path="paiements" element={<SuiviPaiementsPage />} />
        <Route path="history" element={workspacePreview ? <RentalsPage section="history" /> : <HistoriquePartenairePage />} />
        <Route path="notifications" element={<NotificationsPartenairePage />} />
        <Route path="claims" element={workspacePreview ? <ClaimsPage /> : <ReclamationsPage />} />
        <Route path="premium/:id/paiement" element={<PaiementPremiumPage />} />
        <Route path="premium" element={<Navigate to="/partner/annonces" replace />} />
        <Route path="settings" element={<ProfilPartenairePage />} />
        <Route path="*" element={<WorkspaceNotFound />} />
      </Route>
    </Routes>
  );
}
