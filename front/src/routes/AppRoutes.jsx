import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AuthRoutes from "./AuthRoutes";
import { AUTH_PATHS } from "./authPaths";
import ClientRoutes from "./ClientRoutes";
import PartnerRoutes from "./PartnerRoutes";
import PublicRoutes from "./PublicRoutes";
import { workspacePreview } from "../features/workspace/demoConfig";
import RequireRole from "../features/auth/RequireRole";

const backgroundKey = "kritool.workspace.background";

function normalize(path) {
  return path.replace(/\/+$/, "").toLowerCase() || "/";
}

const returnablePaths = new Set(["/", "/explorer", "/categories", "/commentcamarche", "/devenirpartenaire"]);

function readPublicLocation() {
  try {
    const value = JSON.parse(sessionStorage.getItem(backgroundKey));
    if (value && returnablePaths.has(normalize(value.pathname))) return value;
  } catch { /* Existing sessions may contain an older string value. */ }
  return "/";
}

export default function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const path = normalize(location.pathname);
  const authOpen = AUTH_PATHS.has(path);
  const clientOpen = path === "/client/overview" || path === "/dashboard" || path.startsWith("/dashboard/");
  const partnerOpen = path === "/partner" || path.startsWith("/partner/");
  const workspaceOpen = clientOpen || partnerOpen;
  const remembered = readPublicLocation();
  const authBackground = location.state?.authBackground ?? remembered;
  const background = workspaceOpen ? remembered : authOpen ? authBackground : location;
  useEffect(() => {
    if (returnablePaths.has(path)) {
      sessionStorage.setItem(backgroundKey, JSON.stringify({
        pathname: location.pathname, search: location.search, hash: location.hash,
      }));
    }
  }, [path, location.pathname, location.search, location.hash]);

  function closeAuth() {
    navigate(background, {
      replace: true,
      state: typeof background === "string" ? undefined : background.state,
      preventScrollReset: true,
    });
  }

  if (workspaceOpen) {
    const Routes = clientOpen ? ClientRoutes : PartnerRoutes;
    const role = clientOpen ? "client" : "partenaire";
    const renderWorkspace = profile => <Routes location={location} returnTo={remembered} profile={profile} />;
    return workspacePreview ? renderWorkspace() : (
      <RequireRole key={role} role={role}>
        {renderWorkspace}
      </RequireRole>
    );
  }

  return (
    <>
<<<<<<< HEAD
      <PublicRoutes location={background} authOpen={authOpen} />
      {authOpen && <AuthRoutes location={location} background={background} onClose={closeAuth} />}
=======
      {!workspaceOpen && (
        <PublicRoutes location={background} authOpen={authOpen} workspaceOpen={workspaceOpen} onCloseWorkspace={closeWorkspace} />
      )}
      {workspaceOpen && (
        workspacePreview ? workspaceRoutes : (
          <RequireRole key={clientOpen ? "client" : "partenaire"} role={clientOpen ? "client" : "partenaire"}>
            {workspaceRoutes}
          </RequireRole>
        )
      )}
      {authOpen && (
        <AuthRoutes location={location} background={background} onClose={closeAuth} />
      )}
>>>>>>> 8da15b1152e34de18e82a5cf6cd212cd5fd3cd47
    </>
  );
}
