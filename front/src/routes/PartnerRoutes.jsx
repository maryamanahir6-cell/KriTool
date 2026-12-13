import { Navigate, Route, Routes } from "react-router-dom";

import DashboardLayout from "../components/layout/DashboardLayout";
import AjouterAnnonce from "../components/partner/AjouterAnnonce";

import {
  ClaimsPage,
  ClientProfilePage,
  RentalPage,
  RentalsPage,
  WorkspaceNotFound,
} from "../features/workspace/WorkspacePages";

import { workspacePreview } from "../features/workspace/demoConfig";

import TableauBordPartenairePage from "../pages/partenaire/TableauBordPartenairePage";
import MesAnnoncesPage from "../pages/partenaire/MesAnnoncesPage";
import ModifierAnnoncePage from "../pages/partenaire/ModifierAnnoncePage";
import DemandesRecuesPage from "../pages/partenaire/DemandesRecuesPage";
import DetailDemandePage from "../pages/partenaire/DetailDemandePage";
import FicheClientPage from "../pages/partenaire/FicheClientPage";
import HistoriquePartenairePage from "../pages/partenaire/HistoriquePartenairePage";
import SuiviPaiementsPage from "../pages/partenaire/SuiviPaiementsPage";
import PaiementPremiumPage from "../pages/partenaire/PaiementPremiumPage";
import NotificationsPartenairePage from "../pages/partenaire/NotificationsPartenairePage";
import ProfilPartenairePage from "../pages/partenaire/ProfilPartenairePage";
import ReclamationsPage from "../pages/compte/ReclamationsPage";

export default function PartnerRoutes({ location, returnTo, profile }) {
  return (
    <Routes location={location}>
      <Route
        path="/partner"
        element={
          <DashboardLayout
            role="partner"
            returnTo={returnTo}
            profile={profile}
          />
        }
      >
        <Route index element={<Navigate to="overview" replace />} />

        <Route path="overview" element={<TableauBordPartenairePage />} />

        <Route path="ajouter-annonce" element={<AjouterAnnonce />} />
        <Route path="annonces" element={<MesAnnoncesPage />} />
        <Route
          path="annonces/:listingId/modifier"
          element={<ModifierAnnoncePage />}
        />

        <Route
          path="demandes"
          element={
            workspacePreview
              ? <RentalsPage section="requests" />
              : <DemandesRecuesPage />
          }
        />
        <Route
          path="demandes/:rentalId"
          element={workspacePreview ? <RentalPage /> : <DetailDemandePage />}
        />
        <Route
          path="demandes/:rentalId/client"
          element={workspacePreview ? <ClientProfilePage /> : <FicheClientPage />}
        />
        <Route
          path="active-rentals"
          element={<Navigate to="/partner/demandes?statut=en_cours" replace />}
        />
        <Route
          path="history"
          element={
            workspacePreview
              ? <RentalsPage section="history" />
              : <HistoriquePartenairePage />
          }
        />

        <Route path="paiements" element={<SuiviPaiementsPage />} />

        <Route path="notifications" element={<NotificationsPartenairePage />} />
        <Route
          path="claims"
          element={workspacePreview ? <ClaimsPage /> : <ReclamationsPage />}
        />

        <Route path="premium/:id/paiement" element={<PaiementPremiumPage />} />
        <Route
          path="premium"
          element={<Navigate to="/partner/annonces" replace />}
        />

        <Route path="settings" element={<ProfilPartenairePage />} />
        <Route path="*" element={<WorkspaceNotFound />} />
      </Route>
    </Routes>
  );
}