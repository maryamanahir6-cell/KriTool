import { lazy, Suspense, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AUTH_PATHS } from "./authPaths";
import PublicRoutes from "./PublicRoutes";
import WorkspacePanel from "../components/layout/WorkspacePanel";
import { workspacePreview } from "../features/workspace/demoConfig";
import RequireRole from "../features/auth/RequireRole";

const AuthRoutes = lazy(() => import("./AuthRoutes"));
const ClientRoutes = lazy(() => import("./ClientRoutes"));
const PartnerRoutes = lazy(() => import("./PartnerRoutes"));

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

  function closeWorkspace() {
    navigate(remembered, { replace: true, preventScrollReset: true });
  }

  const workspaceRoutes = clientOpen
    ? <ClientRoutes location={location} />
    : <PartnerRoutes location={location} />;
  return (
    <>
      <PublicRoutes location={background} authOpen={authOpen} workspaceOpen={workspaceOpen} onCloseWorkspace={closeWorkspace} />
      {workspaceOpen && (
        <WorkspacePanel label={clientOpen ? "Espace client" : "Espace partenaire"} onClose={closeWorkspace}>
          <Suspense fallback={<p role="status">Chargement de votre espace…</p>}>
            {workspacePreview ? workspaceRoutes : (
              <RequireRole
                key={clientOpen ? "client" : "partenaire"}
                role={clientOpen ? "client" : "partenaire"}
                verifiedRole={location.state?.verifiedRole}
              >
                {workspaceRoutes}
              </RequireRole>
            )}
          </Suspense>
        </WorkspacePanel>
      )}
      {authOpen && (
        <Suspense fallback={<p role="status">Chargement du formulaire…</p>}>
          <AuthRoutes location={location} background={background} onClose={closeAuth} />
        </Suspense>
      )}
    </>
  );
}
