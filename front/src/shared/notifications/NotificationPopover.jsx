import { BellRing, CheckCheck } from "lucide-react";
import NotificationListItem from "./NotificationListItem";
import "./NotificationPopover.css";

export default function NotificationPopover({
  id,
  notifications = [],
  onMarkAllRead,
  onSelect,
  onViewAll,
}) {
  const recentNotifications = notifications.slice(0, 4);
  const unreadCount = notifications.filter(
    (notification) => !notification.read,
  ).length;

  return (
    <section
      id={id}
      className="notification-popover"
      aria-label="Notifications récentes"
    >
      <header className="notification-popover__header">
        <div>
          <h2>Notifications</h2>
          <p>
            {unreadCount
              ? `${unreadCount} non lue${unreadCount > 1 ? "s" : ""}`
              : "Tout est à jour"}
          </p>
        </div>
        <button
          type="button"
          className="notification-popover__mark-read"
          onClick={onMarkAllRead}
          disabled={unreadCount === 0}
        >
          <CheckCheck size={15} aria-hidden="true" />
          Tout lire
        </button>
      </header>

      {recentNotifications.length ? (
        <div className="notification-popover__list">
          {recentNotifications.map((notification) => (
            <NotificationListItem
              key={notification.id}
              notification={notification}
              compact
              onSelect={onSelect}
            />
          ))}
        </div>
      ) : (
        <div className="notification-popover__empty">
          <BellRing size={22} aria-hidden="true" />
          <p>Vous n’avez pas encore de notification.</p>
        </div>
      )}

      <button
        type="button"
        className="notification-popover__view-all"
        onClick={onViewAll}
      >
        Voir toutes les notifications
      </button>
    </section>
  );
}
