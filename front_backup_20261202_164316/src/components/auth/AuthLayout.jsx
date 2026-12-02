
import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { X, Mail } from "lucide-react";
import "./AuthLayout.css";

export default function AuthLayout({ onClose }) {
    const { pathname } = useLocation();

    const [emailSending, setEmailSending] = useState(false);

    const handleKeyDown = (event) => {
        if (
            event.key === "Escape" &&
            !event.defaultPrevented &&
            !emailSending
        ) {
            onClose();
        }
    };

    return (
        <div className="jir-auth">
            <section
                className="jir-auth__panel"
                aria-label="Accès au compte"
                aria-busy={emailSending}
                onKeyDown={handleKeyDown}
            >
                <div className="jir-auth__controls">
                    <button
                        type="button"
                        className="jir-auth__close"
                        onClick={onClose}
                        disabled={emailSending}
                        aria-label="Fermer le panneau"
                    >
                        <X size={21} aria-hidden="true" />
                    </button>
                </div>

                <div className="jir-auth__content" key={pathname}>
                    <Outlet context={{ setEmailSending }} />
                </div>

                {emailSending && (
                    <div
                        className="jir-auth__loading-overlay"
                        role="status"
                        aria-live="polite"
                    >
                        <div className="jir-auth__loading-card">
                            <div className="jir-auth__loading-icon">
                                <Mail size={30} />
                            </div>

                            <h3>Envoi de l'e-mail en cours...</h3>

                            <p>
                                Veuillez patienter pendant que nous envoyons
                                votre e-mail.
                            </p>

                            <div className="jir-auth__spinner"></div>

                            <span className="jir-auth__loading-note">
                                Merci de patienter
                            </span>
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
}
