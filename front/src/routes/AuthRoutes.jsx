import {
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import AuthLayout from "../features/auth/components/AuthLayout";
import Connexion from "../features/auth/components/Connexion";
import Inscription from "../features/auth/components/Inscription";
import MotDePasseOublie from "../features/auth/components/MotDePasseOublie";
import VerificationEmail from "../features/auth/components/VerificationEmail";
import { cacheProfile, fetchProfile } from "../features/auth/api/profileApi";
import { clearOnce } from "../shared/api/once";
import { saveSessionToken } from "../features/auth/sessionToken";

export default function AuthRoutes({ location, background, onClose }) {
  const navigate = useNavigate();
  const email = location.state?.email;

  async function handleLoginVerified(token, remember = false) {
    let profile;
    try {
      profile = await fetchProfile(token);
    } catch {
      throw new Error("Profil indisponible. Recommence la connexion.");
    }

    if (profile.role === "admin" || profile.role === "administrateur") {
      clearOnce();
      saveSessionToken(token, remember);
      cacheProfile(token, profile);
      navigate("/admin/overview", { replace: true });
      return;
    }

    if (profile.role !== "client" && profile.role !== "partenaire") {
      throw new Error("Aucun espace configuré pour le rôle de ce compte.");
    }

    clearOnce();
    saveSessionToken(token, remember);
    cacheProfile(token, profile);
    const returnPath = typeof background === "string" ? background : background?.pathname;
    const publicPages = ["/", "/explorer", "/categories", "/faq", "/commentcamarche", "/devenirpartenaire", "/devenirclient"];
    const equipmentPage = /^\/equipement\/\d+\/?$/i.test(returnPath ?? "");
    const roles = [profile.role, ...(Array.isArray(profile.roles) ? profile.roles : [])];
    const clientReservation = roles.includes("client") && /^\/dashboard\/(?:payments\?reservation=\d+|reservations)$/.test(returnPath ?? "");
    const partnerReservation = roles.includes("partenaire") && /^\/partner\/demandes\/\d+$/.test(returnPath ?? "");
    navigate(
      publicPages.includes(returnPath?.toLowerCase()) || equipmentPage || clientReservation || partnerReservation
        ? background
        : "/",
      {
      replace: true,
      preventScrollReset: true,
      },
    );
  }

  const openAuth = (path, additionalState = {}) => {
    navigate(path, {
      state: {
        ...location.state,
        authBackground: background,
        ...additionalState,
      },
    });
  };

  return (
    <Routes location={location}>
      <Route element={<AuthLayout onClose={onClose} />}>
        <Route
          path="/connexion"
          element={
            <Connexion
              onInscription={() => openAuth("/inscription")}
              onMotDePasseOublie={() =>
                openAuth("/mot-de-passe-oublie")
              }
              onLogin={handleLoginVerified}
            />
          }
        />
        <Route
          path="/inscription"
          element={
            <Inscription
              onConnexion={() => openAuth("/connexion")}
              onVerification={({ email: registeredEmail, horloge }) =>
                openAuth("/verification-email", {
                  email: registeredEmail,
                  horloge,
                  authFlow: "registration",
                })
              }
            />
          }
        />
        <Route
          path="/mot-de-passe-oublie"
          element={
            <MotDePasseOublie onConnexion={() => openAuth("/connexion")} />
          }
        />
        <Route
          path="/verification-email"
          element={
            email ? (
              <VerificationEmail
                email={email}
                horloge={location.state?.horloge}
                onConnexion={() => openAuth("/connexion")}
              />
            ) : (
              <Navigate
                to="/connexion"
                replace
                state={{ authBackground: background }}
              />
            )
          }
        />
      </Route>
    </Routes>
  );
}
