import { Link, Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from '../features/admin/layouts/AdminLayout';
import DemandesPremiumPage from '../features/admin/pages/DemandesPremiumPage';
import TableauBordAdminPage from '../features/admin/pages/TableauBordAdminPage';
import ReclamationsAdminPage from '../features/admin/pages/ReclamationsAdminPage';
import RevenusAdminPage from '../features/admin/pages/RevenusAdminPage';

export default function AdminRoutes() {
  return (
    <Routes>
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="overview" replace />} />
        <Route path="overview" element={<TableauBordAdminPage />} />
        <Route path="claims" element={<ReclamationsAdminPage />} />
        <Route path="premium" element={<DemandesPremiumPage />} />
        <Route path="revenus" element={<RevenusAdminPage />} />
        <Route path="*" element={<><h1>Page introuvable</h1><Link to="/admin/overview">Retour au tableau de bord</Link></>} />
      </Route>
    </Routes>
  );
}