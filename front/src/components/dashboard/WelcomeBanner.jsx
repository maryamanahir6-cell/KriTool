import "./WelcomeBanner.css";

function ToolboxIllustration() {
  return (
    <svg
      className="welcome-banner__svg"
      viewBox="0 0 320 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Plan de travail */}
      <rect x="16" y="166" width="288" height="10" rx="5" fill="#CBD5E1" />

      {/* Marteau à gauche */}
      <g transform="rotate(-18 75 115)">
        <rect x="70" y="72" width="10" height="86" rx="4" fill="#D97706" />
        <path d="M52 62H96L102 74H52V62Z" fill="#475569" />
        <rect x="48" y="60" width="12" height="16" rx="2" fill="#334155" />
      </g>

      {/* Perceuse / visseuse */}
      <g transform="translate(105, 86)">
        <rect x="18" y="16" width="46" height="24" rx="6" fill="#0284C7" />
        <rect x="64" y="22" width="14" height="12" rx="2" fill="#334155" />
        <rect x="78" y="26" width="18" height="4" rx="2" fill="#94A3B8" />
        <path d="M28 40H42L38 68H24L28 40Z" fill="#1E293B" />
        <rect x="20" y="66" width="24" height="8" rx="3" fill="#F97316" />
      </g>

      {/* Clé plate */}
      <g transform="rotate(16 218 85)">
        <rect x="213" y="45" width="10" height="82" rx="4" fill="#94A3B8" />
        <circle cx="218" cy="42" r="12" fill="#94A3B8" />
        <circle cx="218" cy="39" r="5" fill="#F1F5F9" />
      </g>

      {/* Tournevis */}
      <g transform="rotate(-12 246 95)">
        <rect x="243" y="34" width="5" height="52" rx="2" fill="#64748B" />
        <rect x="238" y="82" width="15" height="36" rx="6" fill="#F97316" />
      </g>

      {/* Pinceau */}
      <g transform="rotate(8 272 95)">
        <rect x="268" y="64" width="8" height="54" rx="3" fill="#F59E0B" />
        <rect x="263" y="54" width="18" height="12" rx="2" fill="#94A3B8" />
        <path d="M262 34H282L280 54H264L262 34Z" fill="#78350F" />
      </g>

      {/* Caisse à outils KriTool au premier plan */}
      <path
        d="M168 104C168 97.3726 173.373 92 180 92H236C242.627 92 248 97.3726 248 104V112H238V104C238 102.895 237.105 102 236 102H180C178.895 102 178 102.895 178 104V112H168V104Z"
        fill="#334155"
      />
      <rect x="134" y="110" width="148" height="56" rx="8" fill="#F97316" />
      <rect x="134" y="130" width="148" height="6" fill="#EA580C" />
      <rect x="166" y="125" width="14" height="16" rx="3" fill="#F8FAFC" />
      <rect x="236" y="125" width="14" height="16" rx="3" fill="#F8FAFC" />
    </svg>
  );
}

export default function WelcomeBanner({
  userName = "Yasmine",
  onNewReservation,
}) {
  const firstName = userName.trim().split(" ")[0] || "Yasmine";

  return (
    <section className="welcome-banner" aria-labelledby="welcome-heading">
      <div className="welcome-banner__content">
        <h1 id="welcome-heading" className="welcome-banner__title">
          Bonjour, {firstName}
        </h1>

        <p className="welcome-banner__subtitle">
          Voici où en sont vos projets et locations.
        </p>

        <button
          type="button"
          className="welcome-banner__cta"
          onClick={onNewReservation}
        >
          Nouvelle réservation
        </button>
      </div>

      <div className="welcome-banner__visual">
        <ToolboxIllustration />
      </div>
    </section>
  );
}
