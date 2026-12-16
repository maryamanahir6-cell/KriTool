import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "../layouts/DashboardLayout";
import { workspacePreview } from "../features/workspace/demoConfig";


const DevenirClientPage = lazy(() => import("../features/partner/pages/DevenirClientPage"));
const SuiviPaiementsPage = lazy(() => import("../features/partner/pages/SuiviPaiementsPage"));
const AjouterAnnonce = lazy(() => import("../features/partner/pages/AjouterAnnonce"));
const MesAnnoncesPage = lazy(() => import("../features/partner/pages/MesAnnoncesPage"));
const ModifierAnnoncePage = lazy(() => import("../features/partner/pages/ModifierAnnoncePage"));
const PaiementPremiumPage = lazy(() => import("../features/partner/pages/PaiementPremiumPage"));
const TableauBordPartenairePage = lazy(() => import("../features/partner/pages/TableauBordPartenairePage"));
const DemandesRecuesPage = lazy(() => import("../features/partner/pages/DemandesRecuesPage"));
const DetailDemandePage = lazy(() => import("../features/partner/pages/DetailDemandePage"));
const HistoriquePartenairePage = lazy(() => import("../features/partner/pages/HistoriquePartenairePage"));
const ProfilPartenairePage = lazy(() => import("../features/partner/pages/ProfilPartenairePage"));
const FicheClientPage = lazy(() => import("../features/partner/pages/FicheClientPage"));
const NotificationsPartenairePage = lazy(() => import("../features/partner/pages/NotificationsPartenairePage"));
const ReclamationsPage = lazy(() => import("../features/account/pages/ReclamationsPage"));
const workspacePage = (nom) => lazy(() => import("../features/workspace/WorkspacePages")
  .then(pages => ({ default: pages[nom] })));
const ClaimsPage = workspacePage("ClaimsPage");
const ClientProfilePage = workspacePage("ClientProfilePage");
const RentalPage = workspacePage("RentalPage");
const RentalsPage = workspacePage("RentalsPage");
const WorkspaceNotFound = workspacePage("WorkspaceNotFound");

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
