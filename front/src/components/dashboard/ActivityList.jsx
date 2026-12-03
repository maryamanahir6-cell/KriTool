import { Check, MessageSquare, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import "./ActivityList.css";
import "./Card.css";

const VISUAL_CONFIG = {
  green: { icon: Check, variant: "green" },
  confirmed: { icon: Check, variant: "green" },
  blue: { icon: MessageSquare, variant: "blue" },
  message: { icon: MessageSquare, variant: "blue" },
  gray: { icon: Wrench, variant: "gray" },
  completed: { icon: Wrench, variant: "gray" },
};

function resolveVisual(item) {
  const rawKey = String(
    item.variant ?? item.type ?? item.status ?? "",
  ).toLowerCase();

  if (rawKey.includes("confirm") || rawKey === "green") {
    return VISUAL_CONFIG.green;
  }
  if (rawKey.includes("messag") || rawKey === "blue") {
    return VISUAL_CONFIG.blue;
  }
  return VISUAL_CONFIG.gray;
}

export default function ActivityList({
  title = "Activité récente",
  activities = [],
  emptyMessage = "Aucune activité récente à afficher.",
}) {
  return (
    <article
      className="card activity-card"
      aria-labelledby="activity-card-heading"
    >
      <div className="card__header activity-card__header">
        <h2 id="activity-card-heading" className="card__title">
          {title}
        </h2>
        <Link className="card__action" to="/dashboard/history">
          Voir tout
        </Link>
      </div>

      {activities.length === 0 ? (
        <p className="activity-card__empty">{emptyMessage}</p>
      ) : (
        <ul className="activity-timeline">
          {activities.map((item, index) => {
            const { icon: Icon, variant } = resolveVisual(item);
            const itemTitle = item.title ?? item.action ?? "Activité";
            const itemSubtitle =
              item.subtitle ?? item.target ?? item.description ?? "";
            const badgeText = item.badge ?? item.status;
            const activityTime =
              item.time ?? item.timeLabel ?? item.timestamp ?? item.createdAt;

            return (
              <li
                key={item.id ?? `${itemTitle}-${index}`}
                className="activity-item"
              >
                <span
                  className={`activity-item__icon activity-item__icon--${variant}`}
                  aria-hidden="true"
                >
                  <Icon size={17} strokeWidth={2.4} />
                </span>

                <div className="activity-item__body">
                  <div className="activity-item__top">
                    <h3 className="activity-item__title">{itemTitle}</h3>
                    {badgeText && (
                      <span
                        className={`activity-item__badge activity-item__badge--${variant}`}
                      >
                        {badgeText}
                      </span>
                    )}
                  </div>

                  {(itemSubtitle || activityTime) && (
                    <div className="activity-item__meta">
                      {itemSubtitle && (
                        <p className="activity-item__subtitle">
                          {itemSubtitle}
                        </p>
                      )}
                      {activityTime && (
                        <time className="activity-item__time">
                          {activityTime}
                        </time>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}
