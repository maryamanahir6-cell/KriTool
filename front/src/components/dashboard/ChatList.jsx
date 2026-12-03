import { Link } from "react-router-dom";
import "./ChatList.css";
import "./Card.css";

const TONES = ["orange", "blue", "green", "slate"];

function getInitials(name = "") {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "?"
  );
}

export default function ChatList({
  title = "Messages",
  contacts = [],
  onOpenChat,
  emptyMessage = "Aucune conversation pour le moment.",
}) {
  return (
    <article className="card chat-card" aria-labelledby="chat-card-heading">
      <div className="card__header">
        <h2 id="chat-card-heading" className="card__title">
          {title}
        </h2>
        <Link className="chat-card__all-link" to="/dashboard/messages">
          Voir tous les messages
        </Link>
      </div>

      {contacts.length === 0 ? (
        <p className="chat-card__empty">{emptyMessage}</p>
      ) : (
        <ul className="chat-list">
          {contacts.map((contact, index) => (
            <li key={contact.id ?? contact.name}>
              <button
                type="button"
                className="chat-item"
                onClick={() => onOpenChat?.(contact)}
                aria-label={`Ouvrir la conversation avec ${contact.name}`}
              >
                <span
                  className={`chat-item__avatar chat-item__avatar--${TONES[index % TONES.length]}`}
                  aria-hidden="true"
                >
                  {getInitials(contact.name)}
                </span>
                <span className="chat-item__text">
                  <span className="chat-item__name">{contact.name}</span>
                  {contact.subject && (
                    <span className="chat-item__subject">
                      {contact.subject}
                    </span>
                  )}
                </span>
                {contact.unread > 0 && (
                  <span className="chat-item__badge">{contact.unread}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
