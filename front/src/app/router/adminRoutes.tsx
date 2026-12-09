import { Link, Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from '../layouts/AdminLayout';
import DemandesPremiumPage from '../../pages/admin/DemandesPremiumPage';
import TableauBordAdminPage from '../../pages/admin/TableauBordAdminPage';
import ReclamationsAdminPage from '../../pages/admin/ReclamationsAdminPage';
import RevenusAdminPage from '../../pages/admin/RevenusAdminPage';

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