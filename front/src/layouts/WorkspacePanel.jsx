import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import "../features/auth/components/AuthLayout.css";
import "./WorkspacePanel.css";

export default function WorkspacePanel({ label, onClose, children }) {
  const closeButton = useRef(null);

  useEffect(() => {
    closeButton.current?.focus({ preventScroll: true });
  }, []);

  function handleKeyDown(event) {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.stopPropagation();
    onClose();
  }

  return (
    <div className="jir-auth jir-workspace">
      <button
        ref={closeButton}
        type="button"
        className="jir-workspace__close"
        onClick={onClose}
        aria-label="Fermer mon espace"
      >
        <X size={20} aria-hidden="true" />
      </button>
      <section
        id="workspace-panel"
        className="jir-auth__panel jir-workspace__panel"
        role="dialog"
        aria-label={label}
        onKeyDown={handleKeyDown}
      >
        <div className="jir-workspace__body">{children}</div>
      </section>
    </div>
  );
}
