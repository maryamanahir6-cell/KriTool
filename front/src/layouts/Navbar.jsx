import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Bell,
  LayoutGrid,
  Menu,
  Moon,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useLogout } from "../shared/hooks/useLogout";
import useTheme from "../shared/hooks/useTheme";
import MotionToggleButton from "../shared/ui/MotionToggleButton";
import logoMark from "../assets/logoKritool.webp?no-inline";
import { getSessionToken } from "../features/auth/sessionToken";
import "./Navbar.css";

const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");
const dashboardByRole = { client: "/dashboard", partenaire: "/partner", admin: "/admin", administrateur: "/admin" };
const notificationsByDashboard = {
  "/dashboard": "/dashboard/notifications",
  "/partner": "/partner/notifications",
};

function usePublicWorkspace(token) {
  const [verified, setVerified] = useState(null);

  useEffect(() => {
    if (!token) return undefined;

    const controller = new AbortController();
    async function loadRole() {
      try {
        const response = await fetch(`${apiBase}/profile`, {
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok) return;
        const result = await response.json();
        const profile = result?.user ?? result?.utilisateur ?? result?.data ?? result;
        const role = profile?.role;
        if (!controller.signal.aborted && Object.hasOwn(dashboardByRole, role)) {
          setVerified({ token, role });
        }
      } catch {
        // The public pages remain usable when the profile cannot be checked.
      }
    }

    void loadRole();
    return () => controller.abort();
  }, [token]);

  return verified?.token === token ? dashboardByRole[verified.role] : null;
}

const LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/explorer", label: "Explorer" },
  { to: "/categories", label: "Catégories" },
  { to: "/faq", label: "FAQ" },
];

function NavigationLinks({ onNavigate }) {
  return LINKS.map(({ to, label }) => (
    <NavLink
      key={to}
      to={to}
      end={to === "/"}
      className="jir-nav__link"
      onClick={onNavigate}
    >
      {label}
    </NavLink>
  ));
}

export default function Navbar({ authOpen = false, workspaceOpen = false, onCloseWorkspace }) {
  const [openPath, setOpenPath] = useState(null);
  const { darkMode, toggleTheme } = useTheme();
  const location = useLocation();
  const { pathname } = location;
  const menuOpen = openPath === pathname;
  const authState = { authBackground: location };
  const dashboard = usePublicWorkspace(authOpen ? null : getSessionToken());
  const notificationsPath = dashboard ? notificationsByDashboard[dashboard] : null;
  const { logout, busy, error } = useLogout();

  const closeMenu = () => setOpenPath(null);
  const desktopNavRef = useRef(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0, opacity: 0 });

  useLayoutEffect(() => {
    const nav = desktopNavRef.current;
    if (!nav) return;

    const updateIndicator = () => {
      const active = nav.querySelector('.jir-nav__link[aria-current="page"]');
      if (!active) {
        setIndicator((prev) => ({ ...prev, opacity: 0 }));
        return;
      }
      const width = Math.max(18, Math.round(active.offsetWidth * 0.55));
      const left = active.offsetLeft + (active.offsetWidth - width) / 2;
      setIndicator({ left, width, opacity: 1 });
    };

    updateIndicator();
    window.addEventListener("resize", updateIndicator);
    return () => window.removeEventListener("resize", updateIndicator);
  }, [pathname]);

  const isHomePage = pathname === "/";

  return (
    <header
      className={`jir-nav jir-nav--glass${dashboard ? " jir-nav--session" : ""}${isHomePage ? " jir-nav--home" : " jir-nav--interior"}`}
      onKeyDown={(event) => {
        if (event.key === "Escape") closeMenu();
      }}
    >
      <div className="jir-nav__bar">
        <Link to="/" className="jir-nav__brand" onClick={closeMenu}>
          <span className="jir-nav__brand-icon" aria-hidden="true">
            <img src={logoMark} className="logo__mark" alt="" width={72} height={72} />
          </span>
          <span className="jir-nav__brand-text">
            <strong>Kri<span>Tool</span></strong>
            <small>LOUEZ · CRÉEZ</small>
          </span>
        </Link>

        <nav ref={desktopNavRef} className="jir-nav__desktop" aria-label="Navigation principale">
          <NavigationLinks />
          <span
            className="jir-nav__indicator"
            aria-hidden="true"
            style={{
              width: `${indicator.width}px`,
              transform: `translateX(${indicator.left}px)`,
              opacity: indicator.opacity,
            }}
          />
        </nav>

        <div className="jir-nav__actions">
          <div className="jir-nav__tools">
            <button
              type="button"
              className="jir-nav__icon"
              onClick={toggleTheme}
              aria-label={darkMode ? "Activer le mode clair" : "Activer le mode sombre"}
              title={darkMode ? "Activer le mode clair" : "Activer le mode sombre"}
            >
              {darkMode ? <Sun size={21} /> : <Moon size={21} />}
            </button>
            <MotionToggleButton className="jir-nav__icon jir-nav__motion-toggle" size={16} />
          </div>

          <div className="jir-nav__auth">
            {dashboard ? (
              <>
                {notificationsPath && (
                  <Link
                    to={notificationsPath}
                    className="jir-nav__icon jir-nav__notifications"
                    aria-label="Notifications"
                    title="Notifications"
                    onClick={closeMenu}
                  >
                    <Bell size={18} aria-hidden="true" />
                  </Link>
                )}
                {workspaceOpen ? (
                  <button type="button" className="jir-nav__signup jir-nav__workspace"
                    aria-expanded="true" aria-controls="workspace-panel"
                    onClick={onCloseWorkspace}>
                    <LayoutGrid size={18} aria-hidden="true" /> Mon espace
                  </button>
                ) : (
                  <Link to={dashboard} className="jir-nav__signup jir-nav__workspace" onClick={closeMenu}>
                    <LayoutGrid size={18} aria-hidden="true" /> Mon espace
                  </Link>
                )}
                <button type="button" className="jir-nav__login" disabled={busy} onClick={logout}>
                  Déconnexion
                </button>
              </>
            ) : (
              <>
                <Link to="/connexion" state={authState} className="jir-nav__login" onClick={closeMenu}>
                  Connexion
                </Link>
                <Link to="/inscription" state={authState} className="jir-nav__signup" onClick={closeMenu}>
                  <UserRound size={17} aria-hidden="true" /> S’inscrire
                </Link>
              </>
            )}

          </div>

          <button
            type="button"
            className="jir-nav__icon jir-nav__toggle"
            onClick={() => setOpenPath(menuOpen ? null : pathname)}
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={menuOpen}
            aria-controls="jir-mobile-menu"
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {error && <p className="jir-nav__session-error" role="alert">{error}</p>}

      <div className="jir-nav__overlay" hidden={!menuOpen}>
        <button
          type="button"
          className="jir-nav__backdrop"
          onClick={closeMenu}
          aria-label="Fermer le menu"
          tabIndex={-1}
        />
        <nav
          id="jir-mobile-menu"
          className="jir-nav__panel"
          aria-label="Menu mobile"
        >
          <NavigationLinks onNavigate={closeMenu} />
        </nav>
      </div>
    </header>
  );
}
