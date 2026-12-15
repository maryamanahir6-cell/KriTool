import { useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  markAllNotificationsRead as markAllNotificationsReadApi,
  markNotificationRead,
} from "../features/client/api/clientApi";
import { useDashboardData } from "../features/client/hooks/useDashboardData";
import { mockDashboard } from "../features/client/demo/mockDashboard";
import { useWorkspaceDemo } from "../features/workspace/useWorkspaceDemo";
import { workspacePreview } from "../features/workspace/demoConfig";
import {
  CLIENT_NOTIFICATIONS_SYNC_EVENT,
  PARTNER_NOTIFICATIONS_SYNC_EVENT,
  chargerNotificationsPartenaire,
  demoNotificationsPartenaire,
  formaterNotificationPourPopover,
  marquerNotificationPartenaireLue,
  notifierMiseAJourNotificationsPartenaire,
} from "../features/notifications/partenaireNotifications";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import "./DashboardLayout.css";
import "./WorkspaceTheme.css";
import "../shared/ui/WorkspaceUI.css";

const emptyDashboard = { data: {}, loading: false, error: null };

function ClientDashboardLayout({ profile }) {
  return (
    <WorkspaceLayout
      role="client"
      profile={profile}
      dashboard={useDashboardData()}
    />
  );
}

function PartnerDashboardLayout({ profile }) {
  const navigate = useNavigate();
  const [items, setItems] = useState(() =>
    workspacePreview ? demoNotificationsPartenaire : [],
  );
  const [unreadTotal, setUnreadTotal] = useState(() =>
    workspacePreview ? demoNotificationsPartenaire.filter((n) => !n.lu).length : 0,
  );

  const loadNotifications = useCallback((signal) => {
    if (workspacePreview) return;
    chargerNotificationsPartenaire(signal)
      .then(({ notifications, nonLues }) => {
        if (signal?.aborted) return;
        setItems(notifications);
        setUnreadTotal(nonLues);
      })
      .catch(() => {
        // Silencieux dans la barre supérieure pour ne pas bloquer le tableau de bord.
      });
  }, []);

  useEffect(() => {
    if (workspacePreview) return undefined;
    const controller = new AbortController();
    loadNotifications(controller.signal);

    const handleSync = () => loadNotifications();
    window.addEventListener(PARTNER_NOTIFICATIONS_SYNC_EVENT, handleSync);
    return () => {
      controller.abort();
      window.removeEventListener(PARTNER_NOTIFICATIONS_SYNC_EVENT, handleSync);
    };
  }, [loadNotifications]);

  const formattedNotifications = items.map(formaterNotificationPourPopover);

  const handleMarkAllRead = async () => {
    if (unreadTotal === 0) return;
    if (!workspacePreview) {
      try {
        await marquerNotificationPartenaireLue();
        notifierMiseAJourNotificationsPartenaire();
      } catch {
        return;
      }
    }
    setItems((current) => current.map((item) => ({ ...item, lu: true })));
    setUnreadTotal(0);
  };

  const handleSelect = async (notification) => {
    if (!notification.read) {
      if (!workspacePreview) {
        try {
          await marquerNotificationPartenaireLue(notification.id);
          notifierMiseAJourNotificationsPartenaire();
        } catch {
          // On navigue tout de même vers la cible.
        }
      }
      setItems((current) =>
        current.map((item) =>
          item.id === notification.id ? { ...item, lu: true } : item,
        ),
      );
      setUnreadTotal((count) => Math.max(0, count - 1));
    }
    navigate(notification.href ?? "/partner/notifications");
  };

  return (
    <WorkspaceLayout
      role="partner"
      profile={profile}
      dashboard={emptyDashboard}
      partnerNotifications={{
        notifications: formattedNotifications,
        unreadCount: unreadTotal,
        onMarkAllRead: handleMarkAllRead,
        onSelect: handleSelect,
      }}
    />
  );
}

export default function DashboardLayout({ role = "client", profile }) {
  if (role === "partner") return <PartnerDashboardLayout profile={profile} />;
  if (role !== "client")
    return (
      <WorkspaceLayout
        role={role}
        profile={profile}
        dashboard={emptyDashboard}
      />
    );
  if (workspacePreview)
    return (
      <WorkspaceLayout
        role="client"
        profile={profile}
        dashboard={{ data: mockDashboard, loading: false, error: null }}
      />
    );
  return <ClientDashboardLayout profile={profile} />;
}

function WorkspaceLayout({ role, profile, dashboard, partnerNotifications }) {
  const navigate = useNavigate();
  const location = useLocation();
  const scrollContainer = useRef(null);
  const previousPath = useRef(
    location.pathname.replace(/\/+$/, "").toLowerCase(),
  );
  const demo = useWorkspaceDemo();
  const isPartner = role === "partner";
  const isAdmin = role === "admin";
  const base = isAdmin ? "/admin" : isPartner ? "/partner" : "/dashboard";
  const currentPath = location.pathname.replace(/\/+$/, "").toLowerCase();
  const notificationsPath = `${base}/notifications`;
  const showContent = currentPath !== base;
  const [readNotificationIds, setReadNotificationIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notificationActionError, setNotificationActionError] = useState("");

  useEffect(() => {
    scrollContainer.current?.scrollTo({ top: 0 });
  }, [location.pathname]);
  useEffect(() => {
    if (location.pathname.replace(/\/+$/, "").toLowerCase() === base)
      navigate(`${base}/overview`, { replace: true });
  }, [base, location.pathname, navigate]);
  useEffect(() => {
    const enteredNotifications = previousPath.current !== currentPath;
    previousPath.current = currentPath;
    if (
      !isPartner &&
      enteredNotifications &&
      currentPath === notificationsPath
    ) {
      dashboard.refresh?.();
    }
  }, [currentPath, dashboard.refresh, isPartner, notificationsPath]);
  useEffect(() => {
    if (isPartner || typeof dashboard.refresh !== "function") return undefined;

    const refreshOnFocus = () => dashboard.refresh();
    window.addEventListener("focus", refreshOnFocus);
    window.addEventListener(CLIENT_NOTIFICATIONS_SYNC_EVENT, refreshOnFocus);
    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      window.removeEventListener(CLIENT_NOTIFICATIONS_SYNC_EVENT, refreshOnFocus);
    };
  }, [dashboard.refresh, isPartner]);
  useEffect(() => {
    if (
      isPartner ||
      typeof dashboard.refresh !== "function" ||
      currentPath !== notificationsPath
    ) {
      return undefined;
    }

    const refreshWhenVisible = () => {
      if (!document.hidden) dashboard.refresh();
    };
    const intervalId = window.setInterval(refreshWhenVisible, 30000);
    return () => window.clearInterval(intervalId);
  }, [currentPath, dashboard.refresh, isPartner, notificationsPath]);

  const user = role === "client" ? dashboard.data?.user : profile;
  const displayNickname =
    (isPartner || profile?.roles?.includes("partenaire")) &&
    (profile?.surnom || user?.surnom);
  const userName =
    displayNickname ||
    user?.name ||
    user?.firstName ||
    [user?.prenom, user?.nom].filter(Boolean).join(" ") ||
    user?.surnom ||
    (isAdmin ? "Administration" : isPartner ? "Partenaire" : "Client");
  const notificationItems = dashboard.data?.notifications?.items;
  const notificationItemsRef = useRef([]);
  notificationItemsRef.current = Array.isArray(notificationItems)
    ? notificationItems
    : [];
  const clientNotifications = Array.isArray(notificationItems)
    ? notificationItems.map((notification) => ({
        ...notification,
        read:
          notification.read || readNotificationIds.includes(notification.id),
      }))
    : [];
  const markAllClientNotificationsRead = useCallback(async () => {
    setNotificationActionError("");
    const ids = notificationItemsRef.current.map(
      (notification) => notification.id,
    );
    if (typeof dashboard.refresh !== "function") {
      setReadNotificationIds((current) => [...new Set([...current, ...ids])]);
      return;
    }

    try {
      await markAllNotificationsReadApi();
      window.dispatchEvent(new Event(CLIENT_NOTIFICATIONS_SYNC_EVENT));
      setReadNotificationIds((current) => [...new Set([...current, ...ids])]);
      dashboard.refresh();
    } catch (cause) {
      setNotificationActionError(
        cause instanceof Error
          ? cause.message
          : "Impossible de marquer les notifications comme lues.",
      );
    }
  }, [dashboard.refresh]);
  const handleClientNotificationSelect = useCallback(
    (notification) => {
      setNotificationActionError("");
      if (notification.read) {
        navigate(notification.href ?? `${base}/notifications`);
        return;
      }

      if (typeof dashboard.refresh !== "function") {
        setReadNotificationIds((current) => [
          ...new Set([...current, notification.id]),
        ]);
        navigate(notification.href ?? `${base}/notifications`);
        return;
      }

      if (!notification.notificationId) {
        setNotificationActionError(
          "Cette notification ne peut pas être identifiée.",
        );
        navigate(notification.href ?? `${base}/notifications`);
        return;
      }

      markNotificationRead(notification.notificationId)
        .then(() => {
          window.dispatchEvent(new Event(CLIENT_NOTIFICATIONS_SYNC_EVENT));
          setReadNotificationIds((current) => [
            ...new Set([...current, notification.id]),
          ]);
          dashboard.refresh();
        })
        .catch((cause) => {
          setNotificationActionError(
            cause instanceof Error
              ? cause.message
              : "Impossible de marquer la notification comme lue.",
          );
        });
      navigate(notification.href ?? `${base}/notifications`);
    },
    [base, dashboard.refresh, navigate],
  );

  const notifications = partnerNotifications?.notifications ?? clientNotifications;
  const markAllNotificationsRead = partnerNotifications?.onMarkAllRead ?? markAllClientNotificationsRead;
  const handleNotificationSelect = partnerNotifications?.onSelect ?? handleClientNotificationSelect;

  return (
    <div
      className={`dashboard-shell${showContent ? " dashboard-shell--with-content" : ""}${isSidebarCollapsed ? "" : " dashboard-shell--expanded"}`}
    >
      <a className="workspace-skip" href="#workspace-main">
        Aller au contenu
      </a>

      {showContent && (
        <Topbar
          notificationMode={isAdmin ? "hidden" : "popover"}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenMobileMenu={() => setIsMobileMenuOpen((open) => !open)}
          mobileMenuOpen={isMobileMenuOpen}
          notifications={notifications}
          unreadCount={partnerNotifications?.unreadCount ?? dashboard.data?.notifications?.unreadCount ?? notifications.filter((item) => !item.read).length}
          onMarkAllNotificationsRead={markAllNotificationsRead}
          onNotificationSelect={handleNotificationSelect}
          onViewAllNotifications={() => navigate(`${base}/notifications`)}
          profileTo={`${base}/settings`}
          userName={userName}
          userRole={
            isAdmin ? "Administration" : isPartner ? "Partenaire" : "Client"
          }
          userInitials={
            user?.initials ||
            (typeof displayNickname === "string" && displayNickname.trim()
              ? displayNickname.trim().slice(0, 2).toUpperCase()
              : userName
                  .split(" ")
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase())
          }
        />
      )}

      <Sidebar
        role={role}
        profile={profile}
        isCollapsed={isSidebarCollapsed && !isMobileMenuOpen}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        onMouseEnter={() => setIsSidebarCollapsed(false)}
        onMouseLeave={() => setIsSidebarCollapsed(true)}
      />

      {showContent && (
        <div className="dashboard-main-wrapper" ref={scrollContainer}>
          <main id="workspace-main" tabIndex={-1} className="dashboard-content">
            {!isAdmin && workspacePreview && (
              <p className="ws-demo-note">
                Mode maquette · Données et actions locales
              </p>
            )}
            {notificationActionError && (
              <p className="ws-error" role="alert">
                {notificationActionError}
              </p>
            )}
            <div
              className={
                isAdmin
                  ? "ws-page-transition k-admin k-admin-main"
                  : "ws-page-transition"
              }
              key={location.pathname}
            >
              <Outlet
                context={{
                  dashboard,
                  role,
                  base,
                  demo,
                  userName,
                  searchQuery,
                  setSearchQuery,
                  notifications,
                  markAllNotificationsRead,
                  onNotificationSelect: handleNotificationSelect,
                }}
              />
            </div>
          </main>
        </div>
      )}
    </div>
  );
}
