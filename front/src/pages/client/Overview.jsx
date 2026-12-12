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
  const userName =
    outletContext.userName === "Client" ? "" : outletContext.userName || "";

  const rawRentals = Array.isArray(data?.activeRentals)
    ? data.activeRentals
    : EMPTY_LIST;

  const filteredRentals = useMemo(() => {
    if (!normalizedQuery) return rawRentals;
    return rawRentals.filter((rental) =>
      `${rental.toolName ?? ""} ${rental.ownerName ?? ""} ${rental.returnLabel ?? ""} ${rental.returnDate ?? ""}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [rawRentals, normalizedQuery]);

  if (loading)
    return (
      <div className="overview-page atelier-overview" aria-busy="true">
        <WelcomeBanner
          userName={userName}
          onNewReservation={() => navigate("/explorer")}
        />

        <div className="overview-layout">
          <div className="overview-main">
            <div className="overview-top-grid">
              <section
                className="overview-panel overview-skeleton-panel"
                aria-label="Chargement de l’aperçu du compte"
              >
                <div className="overview-panel__header">
                  <span className="overview-skeleton-line overview-skeleton-line--title" />
                  <span className="overview-skeleton-line overview-skeleton-line--link" />
                </div>
                <div className="stats-grid">
                  {[0, 1, 2, 3].map((index) => (
                    <div className="overview-skeleton-card" key={index} />
                  ))}
                </div>
              </section>

              <section
                className="overview-panel overview-skeleton-calendar"
                aria-label="Chargement du calendrier"
              >
                <span className="overview-skeleton-line overview-skeleton-line--title" />
                <div className="overview-skeleton-calendar-grid">
                  {[0, 1, 2, 3, 4, 5, 6].map((index) => (
                    <span className="overview-skeleton-day" key={index} />
                  ))}
                </div>
              </section>
            </div>

            <div className="overview-skeleton-animation" />
          </div>

          <aside className="overview-side" aria-label="Chargement des favoris">
            <div className="overview-skeleton-card overview-skeleton-side" />
          </aside>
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

  return (
    <div className="overview-page atelier-overview">
      <WelcomeBanner
        userName={userName}
        onNewReservation={() => navigate("/explorer")}
      />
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
              <div className="stats-grid atelier-stats">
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

          <DashboardAnimation onNewReservation={() => navigate("/explorer")} />
        </div>

        <aside className="overview-side" aria-label="Favoris disponibles">
          <AvailableFavoritesCard
            favoriteIds={data?.availableFavoriteIds ?? []}
          />
        </aside>
      </div>
    </div>
  );
}
