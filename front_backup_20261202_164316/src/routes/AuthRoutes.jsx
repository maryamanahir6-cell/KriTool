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
                openAuth("/verification-email", { email: loginEmail })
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
