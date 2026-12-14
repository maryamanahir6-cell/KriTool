import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import {
  activateClientWorkspace,
  activatePartnerWorkspace,
  fetchProfile,
  switchWorkspaceRole,
} from "../../auth/api/profileApi";
import { getSessionToken } from "../../auth/sessionToken";
import { clearOnce } from "../../../shared/api/once";
import "./BecomePartnerPage.css";

export default function BecomePartnerPage({
  targetRole = "partenaire",
  onClose,
  onActivated,
}) {
  const token = getSessionToken();
  const location = useLocation();
  const navigate = useNavigate();
  const surnameInput = useRef(null);
  const [surnom, setSurnom] = useState("");
  const [loading, setLoading] = useState(Boolean(token));
  const [profileReady, setProfileReady] = useState(!token);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const requestedReturn = location.state?.returnTo;
  const returnTo =
    typeof requestedReturn === "string" &&
    requestedReturn.startsWith("/") &&
    !requestedReturn.startsWith("//") &&
    requestedReturn !== "/devenirPartenaire"
      ? requestedReturn
      : token
        ? "/dashboard/overview"
        : "/";
  const workspacePath =
    targetRole === "client" ? "/dashboard/overview" : "/partner/overview";

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    fetchProfile(token)
      .then(async (profile) => {
        if (!active) return;
        setSurnom(profile.surnom ?? "");
        setProfileReady(true);
        const roles = Array.isArray(profile.roles)
          ? profile.roles
          : [profile.role];
        if (!roles.includes(targetRole)) return;

        if (profile.role !== targetRole) {
          await switchWorkspaceRole(token, targetRole);
          clearOnce();
        }
        if (active) navigate(workspacePath, { replace: true });
      })
      .catch((cause) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Impossible de charger votre profil.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [navigate, targetRole, token, workspacePath]);

  useEffect(() => {
    if (!loading && token && !error) {
      surnameInput.current?.focus({ preventScroll: true });
    }
  }, [error, loading, token]);

  useEffect(() => {
    function closeOnEscape(event) {
      if (event.key === "Escape") close();
    }
    function close() {
      if (onClose) {
        onClose();
        return;
      }
      navigate(returnTo, { replace: true });
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [navigate, onClose, returnTo]);

  async function submit(event) {
    event.preventDefault();
    const publicName = surnom.trim();
    if (!publicName) {
      setError("Saisissez un surnom public.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const profile =
        targetRole === "client"
          ? await activateClientWorkspace(token, publicName)
          : await activatePartnerWorkspace(token, publicName);
      clearOnce();
      onActivated?.(profile);
      onClose?.();
      navigate(workspacePath, { replace: true });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : `Impossible d’activer l’espace ${targetRole === "client" ? "client" : "partenaire"}.`,
      );
    } finally {
      setSubmitting(false);
    }
  }

  function close() {
    if (onClose) {
      onClose();
      return;
    }
    navigate(returnTo, { replace: true });
  }

  return (
    <div
      className="kt-partner-onboarding"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        className="kt-partner-onboarding__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="kt-partner-onboarding-title"
      >
        <button
          className="kt-partner-onboarding__close"
          type="button"
          onClick={close}
          aria-label="Fermer"
        >
          <X size={19} aria-hidden="true" />
        </button>
        <p className="kt-section-label">
          ESPACE {targetRole === "client" ? "CLIENT" : "PARTENAIRE"}
        </p>
        <h1 id="kt-partner-onboarding-title">
          Activer mon espace {targetRole === "client" ? "client" : "partenaire"}
        </h1>
        <p className="kt-partner-onboarding__description">
          Choisissez le surnom qui sera affiché dans votre espace, puis
          confirmez pour l’activer. Vous pourrez ensuite passer d’un espace à
          l’autre depuis la barre latérale.
        </p>

        {!token ? (
          <div className="kt-partner-onboarding__actions">
            <Link
              className="kt-button kt-button-orange"
              to="/connexion"
              state={{ authBackground: "/devenirPartenaire" }}
            >
              Se connecter
            </Link>
            <Link
              className="kt-partner-onboarding__cancel"
              to="/inscription"
              state={{ authBackground: "/devenirPartenaire" }}
            >
              Créer un compte
            </Link>
            <button className="kt-partner-onboarding__cancel" type="button" onClick={close}>
              Annuler
            </button>
          </div>
        ) : loading ? (
          <p className="kt-partner-onboarding__status" role="status">
            Chargement de votre profil…
          </p>
        ) : !profileReady ? (
          <>
            <p className="kt-partner-onboarding__error" role="alert">
              {error || "Impossible de charger votre profil."}
            </p>
            <button
              className="kt-partner-onboarding__cancel"
              type="button"
              onClick={close}
            >
              Fermer
            </button>
          </>
        ) : (
          <form className="kt-partner-onboarding__form" onSubmit={submit}>
            <label htmlFor="kt-partner-onboarding-surnom">Surnom public</label>
            <input
              ref={surnameInput}
              id="kt-partner-onboarding-surnom"
              name="surnom"
              value={surnom}
              onChange={(event) => setSurnom(event.target.value)}
              maxLength={50}
              autoComplete="nickname"
              required
            />
            {error && (
              <p className="kt-partner-onboarding__error" role="alert">
                {error}
              </p>
            )}
            <div className="kt-partner-onboarding__actions">
              <button
                className="kt-button kt-button-orange"
                type="submit"
                disabled={submitting}
              >
                {submitting
                  ? "Activation…"
                  : `Confirmer et ouvrir l’espace ${targetRole === "client" ? "client" : "partenaire"}`}
              </button>
              <button
                className="kt-partner-onboarding__cancel"
                type="button"
                onClick={close}
                disabled={submitting}
              >
                Annuler
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
