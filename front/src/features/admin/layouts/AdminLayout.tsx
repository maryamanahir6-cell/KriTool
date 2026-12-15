import { Suspense } from "react";
import PageLoading from "../../../shared/ui/PageLoading";
import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../../../layouts/Sidebar';
import Topbar from '../../../layouts/Topbar';
import { useLogout } from '../../../shared/hooks/useLogout';
import '../../../shared/ui/AdminDashboard.css';
import './AdminLayout.css';

export default function AdminLayout() {
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { logout, busy: logoutBusy, error: logoutError } = useLogout();

  return (
    <div className={`dashboard-shell dashboard-shell--with-content k-admin-shell${sidebarCollapsed ? '' : ' dashboard-shell--expanded'}`}>
      <a className="workspace-skip" href="#workspace-main">Aller au contenu</a>
      <Topbar
        notificationMode="hidden"
        onMarkAllNotificationsRead={() => {}}
        onNotificationSelect={() => {}}
        onViewAllNotifications={() => {}}
        onOpenMobileMenu={() => setMobileMenuOpen(open => !open)}
        mobileMenuOpen={mobileMenuOpen}
        userName="Administration"
        userRole="Administration"
        userInitials="AD"
        profileTo="/admin/overview"
      />
      <Sidebar
        role="admin"
        profile={{ name: 'Administration', role: 'admin', roles: ['admin'] }}
        isCollapsed={sidebarCollapsed && !mobileMenuOpen}
        isMobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onMouseEnter={() => setSidebarCollapsed(false)}
        onMouseLeave={() => setSidebarCollapsed(true)}
        onLogout={logout}
        logoutBusy={logoutBusy}
      />
      <div className="dashboard-main-wrapper">
        <main id="workspace-main" className="dashboard-content" tabIndex={-1}>
          <div className="ws-page-transition k-admin k-admin-main" key={location.pathname}>
            {logoutError && <p className="k-admin-error" role="alert">{logoutError}</p>}
            <Suspense fallback={<PageLoading />}><Outlet /></Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
