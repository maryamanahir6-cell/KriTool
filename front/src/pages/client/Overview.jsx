import { Calendar, Clock, PlayCircle, CheckCircle2 } from "lucide-react";
import { useDashboardData } from "../../hooks/useDashboardData";
import StateCard from "../../components/dashboard/StateCard";
import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import WelcomeBanner from "../../components/dashboard/WelcomeBanner";
import ProgressDonut from "../../components/dashboard/ProgressDonut";
import ActiveRentalsCard from "../../components/dashboard/client/ActiveRentalsCard";
import ActivityList from "../../components/dashboard/ActivityList";

const STAT_VISUALS = [
  { icon: Calendar, variant: "blue", highlightSubtitle: true },
  { icon: Clock, variant: "orange", highlightSubtitle: false },
  { icon: PlayCircle, variant: "blue", highlightSubtitle: false },
  { icon: CheckCircle2, variant: "green", highlightSubtitle: false },
];

const FALLBACK_ACTIVITIES = [
  {
    id: "act-1",
    title: "Demande confirmée",
    badge: "Confirmé",
    subtitle: "Perceuse Makita",
    variant: "green",
  },
  {
    id: "act-2",
    title: "Nouveau message",
    badge: "Message",
    subtitle: "Karim Atelier",
    variant: "blue",
  },
  {
    id: "act-3",
    title: "Location terminée",
    badge: "Terminé",
    subtitle: "Tondeuse Bosch",
    variant: "gray",
  },
];
const FALLBACK_ACTIVE_RENTALS = [
  {
    id: "rent-1",
    toolName: "Perceuse à percussion Bosch GSB",
    ownerName: "Karim Atelier",
    returnLabel: "Retour demain à 18h00",
    dailyPrice: "90 MAD/j",
    urgent: true,
  },
  {
    id: "rent-2",
    toolName: "Tondeuse électrique 1800W",
    ownerName: "Youssef Jardinage",
    returnLabel: "Jusqu’au 6 déc.",
    dailyPrice: "130 MAD/j",
    urgent: false,
  },
  {
    id: "rent-3",
    toolName: "Échelle télescopique aluminium 3,8m",
    ownerName: "Nadia Brico",
    returnLabel: "Retrait prévu le 8 déc.",
    dailyPrice: "75 MAD/j",
    urgent: false,
  },
];

export default function Overview() {
  const { data, loading, error } = useDashboardData();
  const outletContext = useOutletContext() || {};
  const searchQuery = outletContext.searchQuery ?? "";
  const setSearchQuery = outletContext.setSearchQuery;

  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [contactFeedback, setContactFeedback] = useState("");

  const rawActivities =
    Array.isArray(data?.activities) && data.activities.length > 0
      ? data.activities
      : FALLBACK_ACTIVITIES;

  const rawActiveRentals =
    Array.isArray(data?.activeRentals) && data.activeRentals.length > 0
      ? data.activeRentals
      : FALLBACK_ACTIVE_RENTALS;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredActivities = useMemo(() => {
    if (!normalizedQuery) return rawActivities;
    return rawActivities.filter((item) => {
      const haystack =
        `${item.title ?? ""} ${item.subtitle ?? ""} ${item.badge ?? ""}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [rawActivities, normalizedQuery]);

  const filteredActiveRentals = useMemo(() => {
    if (!normalizedQuery) return rawActiveRentals;
    return rawActiveRentals.filter((rental) => {
      const haystack =
        `${rental.toolName ?? ""} ${rental.ownerName ?? ""} ${rental.returnLabel ?? ""}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [rawActiveRentals, normalizedQuery]);

  if (loading) {
    return <p role="status">Chargement de la vue d’ensemble...</p>;
  }

  if (error) {
    return <p role="alert">Erreur lors du chargement : {error.message}</p>;
  }

  const stats = data?.stats ?? [];
  const userName = data?.user?.name ?? "Yasmine";
  const progress = data?.progress ?? {};
  const activeRentals = data?.activeRentals;

  const handleContactOwner = (rental) => {
    setContactFeedback(
      `Conversation ouverte avec ${rental.ownerName} (${rental.toolName}).`,
    );
  };

  return (
    <div className="overview-page">
      {normalizedQuery && (
        <div
          role="status"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
            padding: "0.65rem 1rem",
            marginBottom: "1.1rem",
            borderRadius: "10px",
            backgroundColor: "#fff7ed",
            border: "1px solid #fed7aa",
            fontSize: "0.88rem",
            color: "#9a3412",
          }}
        >
          <span>
            Filtrage actif pour <strong>« {searchQuery} »</strong>
          </span>
          {setSearchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              style={{
                border: "none",
                background: "transparent",
                color: "#ea580c",
                fontWeight: 700,
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Effacer
            </button>
          )}
        </div>
      )}
      {/* Statistique principale */}
      <section aria-label="Statistiques principales">
        <div className="stats-grid">
          {stats.map((stat, index) => {
            const visual = STAT_VISUALS[index % STAT_VISUALS.length];
            const title = stat.title ?? stat.label;
            const subtitle = stat.subtitle ?? stat.trend;

            return (
              <StateCard
                key={stat.id ?? title}
                title={title}
                value={stat.value}
                subtitle={subtitle}
                icon={visual.icon}
                variant={stat.variant ?? visual.variant}
                highlightSubtitle={
                  stat.highlightSubtitle ?? visual.highlightSubtitle
                }
              />
            );
          })}
        </div>
      </section>

      {/* banniere de bienvenue et progression */}
      <section
        className="overview_middle-grid"
        aria-label="Progression Mensuelle"
      >
        <WelcomeBanner
          userName={userName}
          onNewReservation={() => setIsBookingModalOpen(true)}
        />

        <ProgressDonut
          percentage={progress.percentage ?? 78}
          breakdown={progress.breakdown}
        />
      </section>

      {/* Ligne 3 : Locations en cours (+ Activité récente à l'étape suivante) */}
      <section
        className="overview-bottom-grid"
        aria-label="Locations en cours et activité récente"
      >
        <ActiveRentalsCard
          rentals={activeRentals}
          onContactOwner={handleContactOwner}
        />
      </section>

      {contactFeedback && (
        <p role="status" style={{ marginTop: "0.85rem", color: "#2563eb" }}>
          {contactFeedback}
        </p>
      )}
      <ActivityList activities={filteredActivities} />

      {/* Retour visuel temporaire en attendant la modale de réservation */}
      {isBookingModalOpen && (
        <div role="status" style={{ marginBottom: "1rem", color: "#ea580c" }}>
          Ouverture du formulaire de nouvelle réservation (modale à venir).{" "}
          <button type="button" onClick={() => setIsBookingModalOpen(false)}>
            Fermer
          </button>
        </div>
      )}
    </div>
  );
}
