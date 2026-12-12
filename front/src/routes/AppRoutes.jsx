import { lazy, Suspense, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AUTH_PATHS } from "./authPaths";
import { workspacePreview } from "../features/workspace/demoConfig";
import RequireRole from "../features/auth/RequireRole";

const AdminRoutes = lazy(() => import("../app/router/adminRoutes"));
const AuthRoutes = lazy(() => import("./AuthRoutes"));
const ClientRoutes = lazy(() => import("./ClientRoutes"));
const PartnerRoutes = lazy(() => import("./PartnerRoutes"));
const PublicRoutes = lazy(() => import("./PublicRoutes"));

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

  let routes;

  if (path === "/admin" || path.startsWith("/admin/")) {
    routes = <AdminRoutes />;
  } else if (workspaceOpen) {
    const Routes = clientOpen ? ClientRoutes : PartnerRoutes;
    const role = clientOpen ? "client" : "partenaire";
    const renderWorkspace = profile => <Routes location={location} returnTo={remembered} profile={profile} />;
    routes = workspacePreview ? renderWorkspace() : (
      <RequireRole key={role} role={role} render={renderWorkspace} />
    );
  } else {
    routes = (
      <>
        <PublicRoutes location={background} authOpen={authOpen} />
        {authOpen && <AuthRoutes location={location} background={background} onClose={closeAuth} />}
      </>
    );
  }

  return (
    <Suspense fallback={<div style={{ minHeight: "100vh" }} />}>
      {routes}
    </Suspense>
  );
}
