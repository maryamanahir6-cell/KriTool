import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "../components/layout/DashboardLayout";
import {
  ClaimsPage, FavoritesPage, PaymentPage, RentalPage, RentalsPage,
  ReviewsPage, SettingsPage, WorkspaceNotFound,
} from "../features/workspace/WorkspacePages";
import Overview from "../pages/client/Overview";
import Notifications from "../pages/client/Notifications";

export default function ClientRoutes({ location, returnTo, profile }) {
  return (
    <Routes location={location}>
<<<<<<< HEAD
      <Route path="/dashboard" element={<DashboardLayout returnTo={returnTo} profile={profile} />}>
=======
      <Route path="/dashboard" element={<DashboardLayout />}>
>>>>>>> 8da15b1152e34de18e82a5cf6cd212cd5fd3cd47
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<Overview />} />
        <Route path="reservations" element={<RentalsPage section="reservations" />} />
        <Route path="reservations/:rentalId" element={<RentalPage />} />
        <Route path="payments" element={<PaymentPage />} />
        <Route path="active-rentals" element={<RentalsPage section="active" />} />
        <Route path="history" element={<RentalsPage section="history" />} />
        <Route path="favorites" element={<FavoritesPage />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="reviews" element={<ReviewsPage />} />
        <Route path="claims" element={<ClaimsPage />} />
        <Route path="profile" element={<Navigate to="/dashboard/settings" replace />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<WorkspaceNotFound />} />
      </Route>
      <Route path="/client/overview" element={<Navigate to="/dashboard/overview" replace />} />
    </Routes>
  );
}
