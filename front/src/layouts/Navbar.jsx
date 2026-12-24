import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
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
import NavbarBrand from "./NavbarBrand";
import { clearSessionToken, getSessionToken, subscribeToSessionToken } from "../features/auth/sessionToken";
import { fetchProfile } from "../features/auth/api/profileApi";
import NotificationPopover from "../shared/notifications/NotificationPopover";
import { chargerNotificationsPartenaire, formaterNotificationPourPopover, marquerNotificationPartenaireLue, routeNotificationPartenaire } from "../features/notifications/partenaireNotifications";
import "./Navbar.css";

const dashboardByRole = { client: "/dashboard", partenaire: "/partner", admin: "/admin", administrateur: "/admin" };
const notificationsByDashboard = {
  "/dashboard": "/dashboard/notifications",
  "/partner": "/partner/notifications",
};

function usePublicWorkspace(token) {
  const [verified, setVerified] = useState(null);

  useEffect(() => {
    if (!token) return undefined;

    let active = true;
    fetchProfile(token).then(profile => {
      if (active && Object.hasOwn(dashboardByRole, profile?.role)) setVerified({ token, role: profile.role });
    }).catch(error => {
      if (active && error?.status === 401) clearSessionToken(token);
    });
    return () => { active = false; };
  }, [token]);

  return verified?.token === token ? dashboardByRole[verified.role] : null;
}

export const liensPublics = [
  { to: "/?public=1", label: "Accueil" },
  { to: "/explorer", label: "Explorer" },
  { to: "/categories", label: "Catégories" },
  { to: "/faq", label: "FAQ" },
];

function NavigationLinks({ onNavigate }) {
  return liensPublics.map(({ to, label }) => (
    <NavLink
      key={to}
      to={to}
      end={to.startsWith("/?")}
      className="jir-nav__link"
      onClick={onNavigate}
    >
      {label}
    </NavLink>
  ));
}

/**
 * @typedef {{ id: number | string, category: string, title: string, message: string, time?: string, read: boolean, href?: string }} NotificationNavbar
 * @typedef {{
 *   dashboard?: string,
 *   profileTo?: string | null,
 *   identity?: { role: string, nickname: string } | null,
 *   notifications: NotificationNavbar[] | null,
 *   unreadCount?: number,
 *   mobileMenuOpen?: boolean,
 *   onOpenMobileMenu?: () => void,
 *   onMarkAllNotificationsRead?: () => void | Promise<void>,
 *   onNotificationSelect?: (notification: NotificationNavbar) => void | Promise<void>,
 *   onViewAllNotifications?: () => void
 * }} NavigationEspace
 * @param {{ workspaceOpen?: boolean, onCloseWorkspace?: () => void, workspace?: NavigationEspace | null }} props
 */
export default function Navbar({ workspaceOpen = false, onCloseWorkspace, workspace = null }) {
  const [openPath, setOpenPath] = useState(null);
  const { darkMode, toggleTheme } = useTheme();
  const location = useLocation();
  const { pathname } = location;
  const menuOpen = openPath === pathname;
  const authState = { authBackground: location };
  const token = useSyncExternalStore(subscribeToSessionToken, getSessionToken);
  const dansEspace = Boolean(workspace);
  const publicDashboard = usePublicWorkspace(dansEspace ? null : token);
  const dashboard = workspace ? workspace.dashboard : publicDashboard;
  const notificationsPath = workspace?.notifications === null ? null : notificationsByDashboard[dashboard];
  const { logout, busy, error } = useLogout();
  const navigate = useNavigate();
  const notificationRef = useRef(null);
  const [notificationScope, setNotificationScope] = useState(null);
  const [recent, setRecent] = useState(null);
  const [notificationError, setNotificationError] = useState("");
  const scope = (token || dansEspace) && notificationsPath ? { token, dashboard, pathname } : null;
  const notificationsOpen = Boolean(scope && notificationScope?.token === token
    && notificationScope.dashboard === dashboard && notificationScope.pathname === pathname);
  const client = dashboard === "/dashboard";
  const notifications = workspace?.notifications ?? recent?.notifications.map(formaterNotificationPourPopover);
  const unreadCount = workspace?.unreadCount ?? recent?.nonLues;

  useEffect(() => {
    if (!notificationsOpen) return;
    const controller = new AbortController();
    if (!dansEspace) chargerNotificationsPartenaire(controller.signal, client).then(data => {
      if (!controller.signal.aborted) setRecent(data);
    }).catch(() => {
      if (!controller.signal.aborted) setNotificationError("Impossible de charger les notifications.");
    });
    const clickExterieur = event => {
      if (!notificationRef.current?.contains(event.target)) setNotificationScope(null);
    };
    document.addEventListener("pointerdown", clickExterieur);
    return () => {
      controller.abort();
      document.removeEventListener("pointerdown", clickExterieur);
    };
  }, [notificationsOpen, client, token, dansEspace]);

  function ouvrirNotifications() {
    setNotificationScope(null);
    if (workspace?.onViewAllNotifications) workspace.onViewAllNotifications();
    else navigate(notificationsPath);
  }

  async function lireNotification(notification) {
    if (workspace) {
      if (notification) {
        setNotificationScope(null);
        await workspace.onNotificationSelect?.(notification);
      } else {
        await workspace.onMarkAllNotificationsRead?.();
      }
      return;
    }
    try {
      if (!notification?.read) await marquerNotificationPartenaireLue(notification?.id, client);
      if (getSessionToken() !== token) return;
      if (notification) {
        setNotificationScope(null);
        navigate(routeNotificationPartenaire(notification.raw, client));
      } else {
        setRecent(data => data && ({ ...data, nonLues: 0, notifications: data.notifications.map(item => ({ ...item, lu: true })) }));
      }
    } catch {
      if (getSessionToken() === token) setNotificationError("Impossible de marquer la notification comme lue.");
    }
  }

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

  const isHeroHeader = pathname === "/" || /^\/explorer\/?$/i.test(pathname);

  return (
    <header
      className={`jir-nav jir-nav--glass${dansEspace ? " jir-nav--workspace" : ""}${token ? " jir-nav--session" : ""}${isHeroHeader ? " jir-nav--home" : " jir-nav--interior"}`}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          closeMenu();
          setNotificationScope(null);
        }
      }}
    >
      <div className="jir-nav__bar">
        <NavbarBrand onClick={closeMenu} />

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
          {workspace?.identity && (
            <div className="jir-nav__identity">
              <span>Espace {workspace.identity.role}</span>
              <strong>{workspace.identity.nickname}</strong>
            </div>
          )}
          <div className="jir-nav__control-group">
            <div className="jir-nav__tools">
              {workspace?.profileTo && <Link to={workspace.profileTo} className="jir-nav__icon jir-nav__profile"
                aria-label="Mon profil" title="Mon profil" onClick={closeMenu}>
                <span className="jir-nav__profile-initial" aria-hidden="true">
                  {workspace.identity?.nickname?.trim().charAt(0).toLocaleUpperCase() || "?"}
                </span>
              </Link>}
              <button
                type="button"
                className="jir-nav__icon"
                onClick={toggleTheme}
                aria-label={darkMode ? "Activer le mode clair" : "Activer le mode sombre"}
                title={darkMode ? "Activer le mode clair" : "Activer le mode sombre"}
              >
                {darkMode ? <Sun size={21} /> : <Moon size={21} />}
              </button>
            </div>

            <div className="jir-nav__auth">
              {dansEspace || token || dashboard ? (
                <>
                  {notificationsPath && (
                    <div className="jir-nav__notification-menu" ref={notificationRef}>
                      <button type="button" className="jir-nav__icon jir-nav__notifications"
                        aria-label={unreadCount ? "Notifications (" + unreadCount + " non lues)" : "Notifications"}
                        aria-expanded={notificationsOpen} aria-controls="jir-public-notifications" onClick={() => {
                          closeMenu();
                          setRecent(null);
                          setNotificationError("");
                          setNotificationScope(notificationsOpen ? null : scope);
                        }}>
                        <Bell size={18} aria-hidden="true" />
                        {unreadCount > 0 && <span className="jir-nav__notification-dot" aria-hidden="true" />}
                      </button>
                      {notificationsOpen && <div id="jir-public-notifications">
                        {notifications ? <NotificationPopover
                          notifications={notifications} unreadCount={unreadCount}
                          onMarkAllRead={() => void lireNotification()} onSelect={item => void lireNotification(item)}
                          onViewAll={ouvrirNotifications} /> : (
                          <div className="notification-popover jir-nav__notification-status">
                            <p role={notificationError ? "alert" : "status"}>{notificationError || "Chargement des notifications…"}</p>
                            <button type="button" className="notification-popover__view-all" onClick={ouvrirNotifications}>Voir toutes les notifications</button>
                          </div>
                        )}
                        {recent && notificationError && <p className="jir-nav__notification-error" role="alert">{notificationError}</p>}
                      </div>}
                    </div>
                  )}
                  {!dansEspace && dashboard && (workspaceOpen ? (
                    <button type="button" className="jir-nav__signup jir-nav__workspace"
                      aria-expanded="true" aria-controls="workspace-panel"
                      onClick={onCloseWorkspace}>
                      <LayoutGrid size={18} aria-hidden="true" /> Mon espace
                    </button>
                  ) : (
                    <Link to={dashboard} className="jir-nav__signup jir-nav__workspace" onClick={closeMenu}>
                      <LayoutGrid size={18} aria-hidden="true" /> Mon espace
                    </Link>
                  ))}
                  {!dansEspace && token && <button type="button" className="jir-nav__login" disabled={busy} onClick={logout}>
                    Déconnexion
                  </button>}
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

            {workspace?.onOpenMobileMenu && (
              <button type="button" className="jir-nav__icon jir-nav__sidebar-toggle"
                aria-label={workspace.mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
                aria-expanded={workspace.mobileMenuOpen} aria-controls="workspace-sidebar" onClick={() => {
                  closeMenu();
                  setNotificationScope(null);
                  workspace.onOpenMobileMenu();
                }}>
                {workspace.mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
              </button>
            )}
          </div>

          <button
            type="button"
            className="jir-nav__icon jir-nav__toggle jir-nav__toggle--public"
            onClick={() => {
              if (workspace?.mobileMenuOpen) workspace.onOpenMobileMenu?.();
              setNotificationScope(null);
              setOpenPath(menuOpen ? null : pathname);
            }}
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
