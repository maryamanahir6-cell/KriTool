import { Calendar, Clock, PlayCircle, CheckCircle2 } from "lucide-react";
import { useDashboardData } from "../../hooks/useDashboardData";
import StateCard from "../../components/dashboard/StateCard";
import { useState } from "react";
import WelcomeBanner from "../../components/dashboard/WelcomeBanner";
import ProgressDonut from "../../components/dashboard/ProgressDonut";

const STAT_VISUALS = [
  { icon: Calendar, variant: "blue", highlightSubtitle: true },
  { icon: Clock, variant: "orange", highlightSubtitle: false },
  { icon: PlayCircle, variant: "blue", highlightSubtitle: false },
  { icon: CheckCircle2, variant: "green", highlightSubtitle: false },
];

export default function Overview() {
  const { data, loading, error } = useDashboardData();
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);

  if (loading) {
    return <p role="status">Chargement de la vue d’ensemble...</p>;
  }

  if (error) {
    return <p role="alert">Erreur lors du chargement : {error.message}</p>;
  }

  const stats = data?.stats ?? [];
  const userName = data?.user?.name ?? "Yasmine";
  const progress = data?.progress ?? {};

  return (
    <div className="overview-page">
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
