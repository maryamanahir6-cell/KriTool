import { ArrowUpRight, Check, Package, Sparkles, Users } from "lucide-react";
import { Link } from "react-router-dom";
import drill from "../../../assets/drill.webp";

const stories = {
  partner: {
    label: "L’espace partenaire",
    heading: "",
    emphasis: "Transformez vos outils en opportunités.",
    lead:
      "Une vitrine simple pour partager votre matériel avec les personnes qui en ont besoin.",
    badges: ["Publiez", "Recevez", "Développez"],
    benefits: [
      "Gérez vos annonces depuis un seul espace",
      "Échangez avec des clients de votre ville",
      "Gardez aussi votre espace client",
    ],
  },
  booking: {
    label: "Pour votre prochaine location",
    heading: "",
    emphasis: "Votre prochain chantier commence ici.",
    lead:
      "Trouvez le bon outil près de chez vous et réservez en quelques minutes.",
    badges: ["Explorez", "Réservez", "Profitez"],
    steps: [
      {
        action: "Explorez",
        description: "les équipements disponibles dans votre ville.",
      },
      {
        action: "Réservez",
        description:
          "en choisissant vos dates, avec le prix complet affiché d’avance.",
      },
      {
        action: "Profitez",
        description: "de votre outil, puis rendez-le et laissez votre avis.",
      },
    ],
    benefits: [
      "Comparez les annonces avant de choisir",
      "Suivez vos demandes depuis votre espace client",
    ],
    action: "Explorer les équipements",
  },
};

export default function PromoStory({ audience = "partner" }) {
  const story = stories[audience] ?? stories.partner;

  return (
    <aside
      className={`kt-partner-story${audience === "booking" ? " kt-partner-story--booking" : ""}`}
      aria-labelledby={`promo-story-${audience}-title`}
    >
      <div className="kt-partner-story__glow" aria-hidden="true" />
      <div className="kt-partner-story__topline">
        <Sparkles size={15} /> {story.label}
      </div>
      <h2 id={`promo-story-${audience}-title`}>
        <span>{story.heading}</span>
        <strong>{story.emphasis}</strong>
      </h2>
      <p className="kt-partner-story__lead">{story.lead}</p>
      {story.steps && (
        <ol className="kt-partner-story__steps">
          {story.steps.map((step) => (
            <li key={step.action}>
              <strong>{step.action}</strong> {step.description}
            </li>
          ))}
        </ol>
      )}
      <div className="kt-partner-scene" aria-hidden="true">
        <div className="kt-partner-scene__orbit kt-partner-scene__orbit--one" />
        <div className="kt-partner-scene__orbit kt-partner-scene__orbit--two" />
        <div
          className="hero-tool"
          data-tool="perceuse"
          style={{
            "--tool-angle": "-14deg",
            "--tool-duration": "6.6s",
            "--tool-delay": "0s",
          }}
        >
          <div className="hero-tool__lift">
            <img
              className="hero-tool__image"
              src={drill}
              alt=""
              width={333}
              height={344}
              draggable="false"
            />
          </div>
        </div>
        <div className="kt-partner-scene__badge kt-partner-scene__badge--top">
          <Package size={15} /> {story.badges[0]}
        </div>
        <div className="kt-partner-scene__badge kt-partner-scene__badge--left">
          <Users size={15} /> {story.badges[1]}
        </div>
        <div className="kt-partner-scene__badge kt-partner-scene__badge--right">
          <ArrowUpRight size={15} /> {story.badges[2]}
        </div>
      </div>
      <ul className="kt-partner-story__benefits">
        {story.benefits.map((benefit) => (
          <li key={benefit}>
            <Check size={16} /> {benefit}
          </li>
        ))}
      </ul>
      {story.action && (
        <Link className="kt-button kt-button-orange" to="/explorer">
          {story.action}
        </Link>
      )}
    </aside>
  );
}
