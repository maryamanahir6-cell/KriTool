import { ClipboardList, LayoutGrid, Moon, Sparkles, Sun, Wallet } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import logo from '../../../assets/logoKritool.webp?no-inline';
import { useLogout } from '../../../shared/hooks/useLogout';
import useTheme from '../../../shared/hooks/useTheme';
import MotionToggleButton from '../../../shared/ui/MotionToggleButton';
import './AdminLayout.css';
import '../../../shared/ui/AdminDashboard.css';

const liens = [
  ['/admin/overview', 'Tableau de bord', LayoutGrid],
  ['/admin/claims', 'Réclamations', ClipboardList],
  ['/admin/premium', 'Demandes Premium', Sparkles],
  ['/admin/revenus', 'Revenus', Wallet],
] as const;

export default function AdminLayout() {
  const { logout, busy, error } = useLogout();
  const { darkMode, toggleTheme } = useTheme();
  return (
    <div className="k-admin">
      <a className="k-admin-skip" href="#admin-contenu">Aller au contenu</a>
      <header className="k-admin-top">
        <Link to="/admin/overview" className="k-admin-brand" aria-label="KriTool · Tableau de bord"><img src={logo} alt="" width="38" height="38" /><b>Kri<span>Tool</span></b><small>Administration</small></Link>
        <div className="k-admin-actions">
          <Link to="/" className="k-admin-return">Retour au site ↗</Link>
          <button
            type="button"
            className="k-admin-button k-admin-theme"
            onClick={toggleTheme}
            aria-label={darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'}
            title={darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'}
          >
            {darkMode ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
          </button>
          <MotionToggleButton className="k-admin-button k-admin-motion" />
          <button className="k-admin-button" disabled={busy} onClick={logout}>Déconnexion</button>
        </div>
      </header>
      {error && <p role="alert" className="k-admin-error">{error}</p>}
      <div className="k-admin-frame">
        <nav className="k-admin-nav" aria-label="Navigation administration">
          {liens.map(([to, label, Icon]) => (
            <NavLink key={to} to={to}>
              <Icon size={19} aria-hidden="true" />{label}
            </NavLink>
          ))}
        </nav>
        <main id="admin-contenu" className="k-admin-main" tabIndex={-1}><Outlet /></main>
      </div>
    </div>
  );
}
