import { Pause, Play } from "lucide-react";
import useMotionPreference from "../hooks/useMotionPreference";

export default function MotionToggleButton({ className, size = 17 }) {
  const { reduceMotion, toggleMotion } = useMotionPreference();
  const title = reduceMotion ? "Réactiver les animations" : "Réduire les animations";

  return (
    <button
      type="button"
      className={className}
      onClick={toggleMotion}
      aria-label="Animations réduites"
      aria-pressed={reduceMotion}
      title={title}
    >
      {reduceMotion ? (
        <Pause size={size} aria-hidden="true" />
      ) : (
        <Play size={size} aria-hidden="true" />
      )}
    </button>
  );
}
