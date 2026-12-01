import { Calendar, Clock, PlayCircle, CheckCircle2 } from "lucide-react";
import { useDashboardData } from "../../hooks/useDashboardData";
import StateCard from "../../components/dashboard/StateCard";

const STAT_VISUALS = [
  { icon: Calendar, variant: "blue", highlightSubtitle: true },
  { icon: Clock, variant: "orange", highlightSubtitle: false },
  { icon: PlayCircle, variant: "blue", highlightSubtitle: false },
  { icon: CheckCircle2, variant: "green", highlightSubtitle: false },
];

export default function Overview() {
  const { data, loading, error } = useDashboardData();

  if (loading) {
    return <p role="status">Chargement de la vue d’ensemble...</p>;
  }

  if (error) {
    return <p role="alert">Erreur lors du chargement : {error}</p>;
  }

  const stats = data?.stats ?? [];

  return (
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
  );
}
