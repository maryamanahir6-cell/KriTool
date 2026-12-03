import { useMemo, useState } from "react";
import { useNavigate, useOutletContext, Link } from "react-router-dom";
import {
  CalendarDays,
  Clock3,
  PackageCheck,
  CheckCircle2,
  ArrowUpRight,
} from "lucide-react";
import { useDashboardData } from "../../hooks/useDashboardData";
import StateCard from "../../components/dashboard/StateCard";
import WelcomeBanner from "../../components/dashboard/WelcomeBanner";
import MonthlyRentalsCard from "../../components/dashboard/MonthlyRentalsCard";
import ReturnCalendar from "../../components/dashboard/ReturnCalendar";
import QuickActionsCard from "../../components/dashboard/QuickActionsCard";
import ChatList from "../../components/dashboard/ChatList";
import "./Overview.css";

const STAT_VISUALS = [
  { icon: CalendarDays, variant: "slate" },
  { icon: Clock3, variant: "orange" },
  { icon: PackageCheck, variant: "blue" },
  { icon: CheckCircle2, variant: "green" },
];

const FALLBACK_CONTACTS = [
  {
    id: "chat-1",
    name: "Karim Atelier",
    subject: "Perceuse Bosch GSB",
    unread: 1,
  },
  {
    id: "chat-2",
    name: "Youssef Jardinage",
    subject: "Tondeuse électrique 1800W",
    unread: 0,
  },
];

export default function Overview() {
  const { data, loading, error } = useDashboardData();
  const navigate = useNavigate();
  const outletContext = useOutletContext() || {};
  const searchQuery = outletContext.searchQuery ?? "";
  const setSearchQuery = outletContext.setSearchQuery;
  const [contactFeedback, setContactFeedback] = useState("");
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const rawContacts =
    Array.isArray(data?.chatContacts) && data.chatContacts.length
      ? data.chatContacts
      : FALLBACK_CONTACTS;

  const filteredContacts = useMemo(() => {
    if (!normalizedQuery) return rawContacts;
    return rawContacts.filter((contact) =>
      `${contact.name ?? ""} ${contact.subject ?? ""}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [rawContacts, normalizedQuery]);

  if (loading)
    return (
      <p role="status" className="overview-state">
        Chargement de votre espace...
      </p>
    );
  if (error)
    return (
      <p role="alert" className="overview-state">
        Erreur lors du chargement : {error.message}
      </p>
    );

  const stats = data?.stats?.length
    ? data.stats
    : [
        {
          id: "reservations",
          title: "Réservations",
          value: 0,
          subtitle: "Toutes vos demandes",
        },
        { id: "pending", title: "En attente", value: 0, subtitle: "À suivre" },
        {
          id: "active",
          title: "Locations en cours",
          value: 0,
          subtitle: "Matériel chez vous",
        },
        {
          id: "completed",
          title: "Terminées",
          value: 0,
          subtitle: "Locations finalisées",
        },
      ];
  const userName = data?.user?.name ?? data?.user?.firstName ?? "Yasmine";

  const handleOpenChat = (contact) => {
    setContactFeedback(`Conversation avec ${contact.name}.`);
  };

  return (
    <div className="overview-page">
      {normalizedQuery && (
        <div className="overview-filter" role="status">
          <span>
            Résultats du tableau de bord pour <strong>« {searchQuery} »</strong>
          </span>
          {setSearchQuery && (
            <button type="button" onClick={() => setSearchQuery("")}>
              Effacer
            </button>
          )}
        </div>
      )}

      <div className="overview-layout">
        <div className="overview-main">
          <WelcomeBanner
            userName={userName}
            onNewReservation={() => navigate("/")}
          />

          <section className="overview-top-grid" aria-label="Aperçu du compte">
            <article
              className="overview-panel"
              aria-labelledby="account-overview-title"
            >
              <div className="overview-panel__header">
                <h2 id="account-overview-title">Aperçu de mon compte</h2>
                <Link
                  to="/dashboard/reservations"
                  className="overview-text-link"
                >
                  Tout consulter <ArrowUpRight size={15} />
                </Link>
              </div>
              <div className="stats-grid">
                {stats.slice(0, 4).map((stat, index) => {
                  const visual = STAT_VISUALS[index];
                  return (
                    <StateCard
                      key={stat.id ?? stat.title ?? stat.label}
                      title={stat.title ?? stat.label}
                      value={stat.value ?? 0}
                      subtitle={stat.subtitle ?? stat.trend}
                      icon={visual.icon}
                      variant={stat.variant ?? visual.variant}
                    />
                  );
                })}
              </div>
            </article>

            <ReturnCalendar />
          </section>

          <MonthlyRentalsCard
            monthlyRentals={data?.monthlyRentals ?? []}
          />
        </div>

        <aside className="overview-side" aria-label="Messages et accès rapides">
          <ChatList contacts={filteredContacts} onOpenChat={handleOpenChat} />
          <QuickActionsCard />
        </aside>
      </div>

      {contactFeedback && (
        <p className="overview-feedback" role="status">
          {contactFeedback}
        </p>
      )}
    </div>
  );
}
