import { lazy } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import DashboardLayout from "../layouts/DashboardLayout";
import { workspacePreview } from "../features/workspace/demoConfig";



const Overview = lazy(() => import("../features/client/pages/Overview"));
const Notifications = lazy(() => import("../features/client/pages/Notifications"));
const ReclamationsPage = lazy(() => import("../features/account/pages/ReclamationsPage"));
const workspacePage = (nom) => lazy(() => import("../features/workspace/WorkspacePages")
  .then(pages => ({ default: pages[nom] })));
const ClaimsPage = workspacePage("ClaimsPage");
const FavoritesPage = workspacePage("FavoritesPage");
const PaymentPage = workspacePage("PaymentPage");
const RentalPage = workspacePage("RentalPage");
const RentalsPage = workspacePage("RentalsPage");
const ReviewsPage = workspacePage("ReviewsPage");
const SettingsPage = workspacePage("SettingsPage");
const WorkspaceNotFound = workspacePage("WorkspaceNotFound");

function AncienLienReservation() {
  const { rentalId } = useParams();
  const id = /^[1-9][0-9]*$/.test(rentalId ?? "") ? rentalId : null;
  return <Navigate to={id ? "/dashboard/payments?reservation=" + encodeURIComponent(id) : "/dashboard/reservations"} replace />;
}

export default function ClientRoutes({ location, returnTo, profile }) {
  return (
    <Routes location={location}>
      <Route path="/dashboard" element={<DashboardLayout returnTo={returnTo} profile={profile} />}>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<Overview />} />
        <Route path="reservations" element={<RentalsPage section="reservations" />} />
        <Route path="reservations/:rentalId" element={workspacePreview ? <RentalPage /> : <AncienLienReservation />} />
        <Route path="payments" element={<PaymentPage />} />
        <Route path="favorites" element={<FavoritesPage />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="reviews" element={<ReviewsPage />} />
        <Route path="claims" element={workspacePreview ? <ClaimsPage /> : <ReclamationsPage />} />
        <Route path="profile" element={<Navigate to="/dashboard/settings" replace />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<WorkspaceNotFound />} />
      </Route>
      <Route path="/client/overview" element={<Navigate to="/dashboard/overview" replace />} />
    </Routes>
  );
}
