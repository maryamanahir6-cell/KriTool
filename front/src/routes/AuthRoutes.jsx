import {
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import AuthLayout from "../components/auth/AuthLayout";
import Connexion from "../components/auth/Connexion";
import Inscription from "../components/auth/Inscription";
import MotDePasseOublie from "../components/auth/MotDePasseOublie";
import VerificationEmail from "../components/auth/VerificationEmail";

export default function AuthRoutes({ location, background, onClose }) {
  const navigate = useNavigate();
  const email = location.state?.email;

  async function handleLoginVerified(token) {
    const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api")
      .replace(/\/+$/, "");

    const response = await fetch(`${apiBase}/profile`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("Profil indisponible. Recommence la connexion.");
    }

    const body = await response.json();
    const profile = body.user ?? body.utilisateur ?? body.data ?? body;

    if (profile.role !== "client" && profile.role !== "partenaire") {
      throw new Error("Aucun espace configuré pour le rôle de ce compte.");
    }

    localStorage.setItem("token", token);
    const returnPath = typeof background === "string" ? background : background?.pathname;
    const publicPages = ["/", "/explorer", "/categories", "/commentcamarche", "/devenirpartenaire"];
    navigate(publicPages.includes(returnPath?.toLowerCase()) ? background : "/", {
      replace: true,
      preventScrollReset: true,
    });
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
              onVerification={({ email: loginEmail }) =>
                openAuth("/verification-email", {
                  email: loginEmail,
                  authFlow: "login",
                })
              }
            />
          }
        />
        <Route
          path="/inscription"
          element={
            <Inscription
              onConnexion={() => openAuth("/connexion")}
              onVerification={({ email: registeredEmail }) =>
                openAuth("/verification-email", {
                  email: registeredEmail,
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
                onConnexion={() => openAuth("/connexion")}
                onVerified={
                  location.state?.authFlow === "login"
                    ? handleLoginVerified
                    : undefined
                }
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
