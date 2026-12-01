import { Outlet, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import "./AuthLayout.css";

export default function AuthLayout({ onClose }) {
  const { pathname } = useLocation();

  return (
    <div className="jir-auth">
      <section
        className="jir-auth__panel"
        aria-label="Accès au compte"
        onKeyDown={(event) => {
          if (event.key === "Escape" && !event.defaultPrevented) onClose();
        }}
      >
        <div className="jir-auth__controls">
          <button
            type="button"
            className="jir-auth__close"
            onClick={onClose}
            aria-label="Fermer le panneau"
          >
            <X size={21} aria-hidden="true" />
          </button>
        </div>
        <div className="jir-auth__content" key={pathname}>
          <Outlet />
        </div>
      </section>
    </div>
  );
}
