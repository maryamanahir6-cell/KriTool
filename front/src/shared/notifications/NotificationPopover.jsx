import { ArrowRight, Bell, BellRing, Check } from "lucide-react";
import NotificationListItem from "./NotificationListItem";
import "./NotificationPopover.css";

export default function NotificationPopover({
  id,
  notifications = [],
  unreadCount: unreadCountProp,
  onMarkAllRead,
  onSelect,
  onViewAll,
}) {
  const recentNotifications = notifications.slice(0, 4);
  const unreadCount =
    typeof unreadCountProp === "number"
      ? unreadCountProp
      : notifications.filter((notification) => !notification.read).length;

  return (
    <section
      id={id}
      className="notification-popover"
      aria-label="Notifications récentes"
    >
      <header className="notification-popover__header">
        <div className="notification-popover__title">
          <Bell size={17} aria-hidden="true" />
          <h2>Notifications</h2>
        </div>
        <button
          type="button"
          className="notification-popover__mark-read"
          onClick={onMarkAllRead}
          disabled={unreadCount === 0}
        >
          <Check size={15} aria-hidden="true" />
          Tout marquer comme lu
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
        <span>Voir toutes les notifications</span>
        <ArrowRight size={15} aria-hidden="true" />
      </button>
    </section>
  );
}
