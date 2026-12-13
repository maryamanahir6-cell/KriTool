import { useEffect, useMemo, useState } from "react";
import { CheckCheck, BellRing } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import NotificationListItem from "../../../shared/notifications/NotificationListItem";
import "../../../shared/notifications/Notifications.css";

const FILTERS = [
  { id: "all", label: "Toutes" },
  { id: "unread", label: "Non lues" },
  { id: "reservation", label: "Réservations" },
  { id: "announcement", label: "Annonces" },
  { id: "comment", label: "Commentaires" },
];
const EMPTY_NOTIFICATIONS = [];

export default function Notifications() {
  const context = useOutletContext() || {};
  const notifications = context.notifications ?? EMPTY_NOTIFICATIONS;
  const markAllNotificationsRead = context.markAllNotificationsRead;
  const onNotificationSelect = context.onNotificationSelect;
  const [activeFilter, setActiveFilter] = useState("all");
  useEffect(() => {
    markAllNotificationsRead?.();
  }, [markAllNotificationsRead]);
  const unreadCount = notifications.filter(
    (notification) => !notification.read,
  ).length;

  const counts = useMemo(
    () => ({
      all: notifications.length,
      unread: unreadCount,
      reservation: notifications.filter(
        (notification) => notification.category === "reservation",
      ).length,
      announcement: notifications.filter(
        (notification) => notification.category === "announcement",
      ).length,
      comment: notifications.filter(
        (notification) => notification.category === "comment",
      ).length,
    }),
    [notifications, unreadCount],
  );

  const filteredNotifications = useMemo(() => {
    if (activeFilter === "unread") {
      return notifications.filter((notification) => !notification.read);
    }
    if (activeFilter !== "all") {
      return notifications.filter(
        (notification) => notification.category === activeFilter,
      );
    }
    return notifications;
  }, [activeFilter, notifications]);

  const groups = useMemo(() => {
    const grouped = new Map();
    filteredNotifications.forEach((notification) => {
      const period = notification.period ?? "Autres";
      const items = grouped.get(period) ?? [];
      items.push(notification);
      grouped.set(period, items);
    });
    return [...grouped.entries()];
  }, [filteredNotifications]);

  return (
    <section className="notifications-page" aria-labelledby="notifications-title">
      <header className="notifications-page__header">
        <div>
          <span className="notifications-page__eyebrow">
            Votre espace KriTool
          </span>
          <h1 id="notifications-title">Notifications</h1>
          <p>Suivez vos réservations, annonces et échanges.</p>
        </div>
        <button
          type="button"
          className="notifications-page__mark-read"
          onClick={markAllNotificationsRead}
          disabled={unreadCount === 0}
        >
          <CheckCheck size={17} aria-hidden="true" />
          Tout marquer comme lu
        </button>
      </header>

      <nav className="notifications-filters" aria-label="Filtrer les notifications">
        {FILTERS.map((filter) => (
          <button
            type="button"
            className={`notifications-filter ${
              activeFilter === filter.id ? "notifications-filter--active" : ""
            }`}
            key={filter.id}
            onClick={() => setActiveFilter(filter.id)}
            aria-pressed={activeFilter === filter.id}
          >
            {filter.label}
            <span>{counts[filter.id]}</span>
          </button>
        ))}
      </nav>

      {filteredNotifications.length ? (
        <div className="notifications-feed">
          {groups.map(([period, items], index) => (
            <section
              className="notifications-feed__group"
              key={period}
              aria-labelledby={`notifications-group-${index}`}
            >
              <h2
                className="notifications-feed__group-title"
                id={`notifications-group-${index}`}
              >
                {period}
              </h2>
              <div className="notifications-feed__items">
                {items.map((notification) => (
                  <NotificationListItem
                    key={notification.id}
                    notification={notification}
                    onSelect={onNotificationSelect}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="notifications-empty">
          <span className="notifications-empty__icon" aria-hidden="true">
            <BellRing size={24} />
          </span>
          <h2>Aucune notification à afficher</h2>
          <p>
            {activeFilter === "unread"
              ? "Vous avez lu toutes vos notifications."
              : "Les nouveautés concernant vos locations apparaîtront ici."}
          </p>
        </div>
      )}
    </section>
  );
}
