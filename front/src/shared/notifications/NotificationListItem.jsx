import { CalendarDays, Check, ChevronRight, MessageSquare, Package } from "lucide-react";
import "./NotificationListItem.css";

const CATEGORY_CONFIG = {
  reservation: { icon: CalendarDays, label: "Réservation" },
  announcement: { icon: Package, label: "Annonce" },
  comment: { icon: MessageSquare, label: "Commentaire" },
  payment: { icon: Check, label: "Paiement" },
};

export default function NotificationListItem({
  notification,
  compact = false,
  showArrow = false,
  onSelect,
}) {
  const config =
    CATEGORY_CONFIG[notification.category] ?? CATEGORY_CONFIG.reservation;
  const Icon = config.icon;

  return (
    <button
      type="button"
      className={`notification-item ${
        notification.read ? "" : "notification-item--unread"
      } ${compact ? "notification-item--compact" : ""}`}
      onClick={() => onSelect?.(notification)}
      aria-label={`${notification.read ? "" : "Non lue : "}${notification.title}. ${notification.message}`}
    >
      <span
        className={`notification-item__icon notification-item__icon--${notification.category}`}
        aria-hidden="true"
      >
        <Icon size={compact ? 15 : 18} />
      </span>

      <span className="notification-item__content">
        <span className="notification-item__heading">
          <span className="notification-item__title">
            {notification.title}
          </span>
          <span className="notification-item__time">{notification.time}</span>
        </span>
        <span className="notification-item__message">
          {notification.message}
        </span>
        {notification.detail && (
          <span className="notification-item__detail">
            <span className="notification-item__category">
              {config.label}
            </span>
            {notification.detail}
          </span>
        )}
      </span>

      {!notification.read && (
        <span className="notification-item__unread-dot" aria-label="Non lue" />
      )}
      {showArrow && (
        <span className="notification-item__arrow" aria-hidden="true">
          <ChevronRight size={16} />
        </span>
      )}
    </button>
  );
}
