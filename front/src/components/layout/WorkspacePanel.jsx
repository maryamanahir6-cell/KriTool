import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import "../auth/AuthLayout.css";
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
      <section
        id="workspace-panel"
        className="jir-auth__panel jir-workspace__panel"
        role="dialog"
        aria-labelledby="workspace-panel-title"
        onKeyDown={handleKeyDown}
      >
        <header className="jir-workspace__header">
          <span id="workspace-panel-title">{label}</span>
          <button ref={closeButton} type="button" className="jir-auth__close" onClick={onClose} aria-label="Fermer mon espace">
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="jir-workspace__body">{children}</div>
      </section>
    </div>
  );
}
