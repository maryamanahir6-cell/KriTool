import { getSessionToken } from "../../auth/sessionToken";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import CodeEmailCard from "../../auth/components/CodeEmailCard";
import {
  activateClientWorkspace,
  activatePartnerWorkspace,
  cacheProfile,
  envoyerCodeChangementEspace,
  fetchProfile,
  switchWorkspaceRole,
  verifierCodeChangementEspace,
} from "../../auth/api/profileApi";
import { clearOnce } from "../../../shared/api/once";
import "./BecomePartnerPage.css";

export default function BecomePartnerPage({ targetRole = "partenaire", integre = false }) {
  const token = getSessionToken();
  const location = useLocation();
  const navigate = useNavigate();
  const client = targetRole === "client";
  const chemin = client ? "/devenirClient" : "/devenirPartenaire";
  const espace = client ? "/dashboard" : "/partner";
  const souhaite = location.state?.workspaceDestination;
  const destination = typeof souhaite === "string"
    && (souhaite === espace || souhaite.startsWith(espace + "/"))
    && !souhaite.startsWith("/partner/devenir-client")
    ? souhaite
    : espace + "/overview";

  const [profil, setProfil] = useState(null);
  const [surnom, setSurnom] = useState("");
  const [chargement, setChargement] = useState(Boolean(token));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const [verification, setVerification] = useState(null);
  const actif = profil?.roles?.includes(targetRole) || profil?.role === targetRole;
  const retour = !token ? "/" : profil?.role === "partenaire" || integre ? "/partner/overview" : "/dashboard/overview";

  useEffect(() => {
    if (!token) return;

    let presente = true;
    async function chargerProfil() {
      try {
        const compte = await fetchProfile(token);
        if (!presente) return;
        setProfil(compte);
        setSurnom(compte.surnom ?? "");

        if (compte.role === targetRole) {
          navigate(destination, { replace: true });
        } else if (compte.roles?.includes(targetRole)) {
          try {
            const actualise = await switchWorkspaceRole(token, targetRole);
            if (!presente || getSessionToken() !== token) return;
            clearOnce();
            cacheProfile(token, actualise);
            navigate(destination, { replace: true });
          } catch (cause) {
            if (!presente) return;
            if (cause?.code === "VERIFICATION_NECESSAIRE") {
              setVerification({ role: cause.verificationRole, surnom: null });
            } else {
              setErreur(cause.message);
            }
          }
        }
      } catch (cause) {
        if (presente) setErreur(cause.message);
      } finally {
        if (presente) setChargement(false);
      }
    }

    void chargerProfil();
    return () => { presente = false; };
  }, [destination, navigate, targetRole, token]);

  async function ouvrir(surnomPublic) {
    if (enCours) return;
    setEnCours(true);
    setErreur("");
    try {
      const actualise = surnomPublic === null
        ? await switchWorkspaceRole(token, targetRole)
        : await (client ? activateClientWorkspace : activatePartnerWorkspace)(token, surnomPublic);
      if (getSessionToken() !== token) return;
      clearOnce();
      cacheProfile(token, actualise);
      navigate(destination, { replace: true });
    } catch (cause) {
      if (cause?.code === "VERIFICATION_NECESSAIRE") {
        setVerification({ role: cause.verificationRole, surnom: surnomPublic });
      } else {
        setErreur(cause.message);
      }
    } finally {
      setEnCours(false);
    }
  }

  const titre = actif
    ? "Ouvrir l’espace " + targetRole
    : client ? "Devenir client" : "Devenir partenaire";
  const lienRetour = <Link className={integre ? "ws-btn" : "kt-partner-onboarding__cancel"} to={retour}>Retour</Link>;

  return (
    <div className={integre ? "ws-page kt-workspace-activation" : "kt-partner-onboarding"}
      onMouseDown={event => {
        if (!integre && !enCours && !verification && event.target === event.currentTarget) navigate(retour);
      }}>
      <section className={integre ? "ws-panel kt-workspace-activation__panel" : "kt-partner-onboarding__dialog"}
        role={integre ? undefined : "dialog"} aria-modal={integre ? undefined : true}
        aria-labelledby="kt-partner-onboarding-title"
        onKeyDown={event => {
          if (!integre && !enCours && !verification && event.key === "Escape") navigate(retour);
        }}>
        {!integre && (
          <Link className="kt-partner-onboarding__close" to={retour} aria-label="Fermer">
            <X size={19} aria-hidden="true" />
          </Link>
        )}
        <h1 id="kt-partner-onboarding-title">{titre}</h1>
        {erreur && <p className="kt-partner-onboarding__error" role="alert">{erreur}</p>}

        {!token ? (
          <div className="kt-partner-onboarding__actions">
            <Link className="kt-button kt-button-orange" to="/connexion" state={{ authBackground: chemin }}>
              Se connecter
            </Link>
            <Link className="kt-partner-onboarding__cancel" to="/inscription" state={{ authBackground: chemin }}>
              Créer un compte
            </Link>
            {lienRetour}
          </div>
        ) : chargement ? (
          <p className="kt-partner-onboarding__status" role="status">Chargement de votre profil…</p>
        ) : !profil ? lienRetour : verification ? (
          <CodeEmailCard
            intro="Vérifiez votre compte par e-mail pour ouvrir cet espace."
            envoyer={() => envoyerCodeChangementEspace(token, verification.role)}
            verifier={async code => {
              await verifierCodeChangementEspace(token, verification.role, code);
              setVerification(null);
              await ouvrir(verification.surnom);
            }}
            annuler={() => setVerification(null)}
          />
        ) : (
          <form className="kt-partner-onboarding__form" onSubmit={event => {
            event.preventDefault();
            if (actif) void ouvrir(null);
            else if (surnom.trim()) void ouvrir(surnom.trim());
            else setErreur("Saisissez un surnom public.");
          }}>
            {!actif && (
              <>
                <p className="kt-partner-onboarding__description">
                  Vous garderez le même compte et pourrez passer d’un espace à l’autre depuis la barre latérale.
                </p>
                {integre && (
                  <dl className="kt-workspace-activation__compte">
                    <div><dt>Compte</dt><dd>{[profil.prenom, profil.nom].filter(Boolean).join(" ") || profil.surnom}</dd></div>
                    <div><dt>E-mail</dt><dd>{profil.email}</dd></div>
                  </dl>
                )}
                <label htmlFor="kt-partner-onboarding-surnom">Surnom public</label>
                <input id="kt-partner-onboarding-surnom" value={surnom} maxLength={50}
                  autoComplete="nickname" required onChange={event => setSurnom(event.target.value)} />
              </>
            )}
            <div className="kt-partner-onboarding__actions">
              <button className="kt-button kt-button-orange" type="submit" disabled={enCours}>
                {enCours ? "Changement en cours…" : actif ? "Ouvrir l’espace" : "Activer mon espace " + targetRole}
              </button>
              {lienRetour}
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
