import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "../layouts/DashboardLayout";
import {
  ClaimsPage, FavoritesPage, PaymentPage, RentalPage, RentalsPage,
  ReviewsPage, SettingsPage, WorkspaceNotFound,
} from "../features/workspace/WorkspacePages";
import Overview from "../features/client/pages/Overview";
import Notifications from "../features/client/pages/Notifications";
import ReclamationsPage from "../features/account/pages/ReclamationsPage";
import { workspacePreview } from "../features/workspace/demoConfig";


export default function ClientRoutes({ location, returnTo, profile }) {
  return (
    <Routes location={location}>
      <Route path="/dashboard" element={<DashboardLayout returnTo={returnTo} profile={profile} />}>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<Overview />} />
        <Route path="reservations" element={<RentalsPage section="reservations" />} />
        <Route path="reservations/:rentalId" element={<RentalPage />} />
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
