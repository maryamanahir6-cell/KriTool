import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "../components/layout/DashboardLayout";
import Overview from "../pages/client/Overview";
import Notifications from "../pages/client/Notifications";

function ClientSectionPlaceholder({ title }) {
  return (
    <section>
      <h1>{title}</h1>
      <p>Cette section de l’espace client sera développée prochainement.</p>
    </section>
  );
}

export default function ClientRoutes({ location }) {
  return (
    <Routes location={location}>
      <Route path="/dashboard" element={<DashboardLayout />}>
        <Route index element={<Overview />} />
        <Route
          path="reservations"
          element={<ClientSectionPlaceholder title="Mes réservations" />}
        />
        <Route
          path="messages"
          element={<ClientSectionPlaceholder title="Messages" />}
        />
        <Route
          path="active-rentals"
          element={<ClientSectionPlaceholder title="Locations en cours" />}
        />
        <Route
          path="history"
          element={<ClientSectionPlaceholder title="Historique" />}
        />
        <Route
          path="favorites"
          element={<ClientSectionPlaceholder title="Favoris" />}
        />
        <Route
          path="notifications"
          element={<Notifications />}
        />
        <Route
          path="reviews"
          element={<ClientSectionPlaceholder title="Mes avis" />}
        />
        <Route
          path="claims"
          element={<ClientSectionPlaceholder title="Réclamations" />}
        />
        <Route
          path="settings"
          element={<ClientSectionPlaceholder title="Paramètres" />}
        />
        <Route
          path="*"
          element={<ClientSectionPlaceholder title="Page client introuvable" />}
        />
      </Route>

      <Route
        path="/client/overview"
        element={<Navigate to="/dashboard" replace />}
      />
    </Routes>
  );
}
