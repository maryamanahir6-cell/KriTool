import { useMemo } from "react";
import { useNavigate, useOutletContext, Link } from "react-router-dom";
import {
  CalendarDays,
  Clock3,
  PackageCheck,
  CheckCircle2,
  ArrowUpRight,
} from "lucide-react";
import StateCard from "../../components/dashboard/StateCard";
import WelcomeBanner from "../../components/dashboard/WelcomeBanner";
import DashboardAnimation from "../../components/dashboard/DashboardAnimation";
import ReturnCalendar from "../../components/dashboard/ReturnCalendar";
import AvailableFavoritesCard from "../../components/dashboard/AvailableFavoritesCard";
import ChatList from "../../components/dashboard/ChatList";
import "./Overview.css";

const STAT_VISUALS = [
  { icon: CalendarDays, variant: "slate" },
  { icon: Clock3, variant: "orange" },
  { icon: PackageCheck, variant: "blue" },
  { icon: CheckCircle2, variant: "green" },
];

const EMPTY_LIST = [];

export default function Overview() {
  const navigate = useNavigate();
  const outletContext = useOutletContext();
  const { data, loading, error } = outletContext.dashboard;
  const searchQuery = outletContext.searchQuery ?? "";
  const setSearchQuery = outletContext.setSearchQuery;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const rawRentals =
    Array.isArray(data?.activeRentals)
      ? data.activeRentals
      : EMPTY_LIST;

  const filteredRentals = useMemo(() => {
    if (!normalizedQuery) return rawRentals;
    return rawRentals.filter((rental) =>
      `${rental.toolName ?? ""} ${rental.ownerName ?? ""} ${rental.returnLabel ?? ""} ${rental.returnDate ?? ""}`
        .toLowerCase().includes(normalizedQuery),
    );
  }, [rawRentals, normalizedQuery]);

  const rawContacts =
    Array.isArray(data?.chatContacts)
      ? data.chatContacts
      : EMPTY_LIST;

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
      <div className="overview-page overview-page--loading" aria-busy="true">
        <p role="status" className="overview-state">
          Chargement des données de votre espace...
        </p>
        <div className="overview-loading" aria-hidden="true">
          <div className="overview-loading__welcome" />
          <div className="overview-loading__main">
            <div className="overview-loading__stats">
              {Array.from({ length: 4 }, (_, index) => (
                <div className="overview-loading__card" key={index} />
              ))}
            </div>
            <div className="overview-loading__panel" />
          </div>
          <div className="overview-loading__side">
            <div className="overview-loading__panel" />
            <div className="overview-loading__panel" />
          </div>
        </div>
      </div>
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
          value: rawRentals.length,
          subtitle: "Matériel chez vous",
        },
        {
          id: "completed",
          title: "Terminées",
          value: 0,
          subtitle: "Locations finalisées",
        },
      ];
  const { userName } = outletContext;

  const handleOpenChat = (contact) => {
    const query = contact.rentalId ? `?rental=${encodeURIComponent(contact.rentalId)}` : "";
    navigate(`/dashboard/messages${query}`);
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

            <ReturnCalendar rentals={filteredRentals} />
          </section>

          <DashboardAnimation onNewReservation={() => navigate("/")} />
        </div>

        <aside className="overview-side" aria-label="Messages et favoris">
          <ChatList contacts={filteredContacts} onOpenChat={handleOpenChat} />
          <AvailableFavoritesCard
            favoriteIds={data?.availableFavoriteIds ?? []}
          />
        </aside>
      </div>

    </div>
  );
}
