import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { AUTH_PATHS } from "./authPaths";
import { workspacePreview } from "../features/workspace/demoConfig";
import RequireRole from "../features/auth/RequireRole";
import { fetchProfile } from "../features/auth/api/profileApi";
import { clearSessionToken, getSessionToken } from "../features/auth/sessionToken";

const AdminRoutes = lazy(() => import("./AdminRoutes"));
const AuthRoutes = lazy(() => import("./AuthRoutes"));
const ClientRoutes = lazy(() => import("./ClientRoutes"));
const PartnerRoutes = lazy(() => import("./PartnerRoutes"));
const PublicRoutes = lazy(() => import("./PublicRoutes"));

const backgroundKey = "kritool.workspace.background";
const lastPartnerLocationKey = "kritool.lastPartnerLocation";
const publicOverrideKey = "kritool.publicOverride";

function normalize(path) {
  return path.replace(/\/+$/, "").toLowerCase() || "/";
}

const returnablePaths = new Set([
  "/",
  "/explorer",
  "/categories",
  "/faq",
  "/devenirpartenaire",
]);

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
  const publicOverride =
    new URLSearchParams(location.search).get("public") === "1"
    || sessionStorage.getItem(publicOverrideKey) === "1";
  const authOpen = AUTH_PATHS.has(path);
  const clientOpen = path === "/client/overview" || path === "/dashboard" || path.startsWith("/dashboard/");
  const partnerOpen = path === "/partner" || path.startsWith("/partner/");
  const workspaceOpen = clientOpen || partnerOpen;
  const remembered = readPublicLocation();
  const authBackground = location.state?.authBackground ?? remembered;
  const background = workspaceOpen ? remembered : authOpen ? authBackground : location;
  const [lastPartnerLocation, setLastPartnerLocation] = useState(null);
  const [persistentChecked, setPersistentChecked] = useState(false);

  useEffect(() => {
    if (returnablePaths.has(path)) {
      sessionStorage.setItem(backgroundKey, JSON.stringify({
        pathname: location.pathname, search: location.search, hash: location.hash,
      }));
    }
  }, [path, location.pathname, location.search, location.hash]);

  useEffect(() => {
    if (partnerOpen) {
      sessionStorage.removeItem(publicOverrideKey);
      localStorage.setItem(
        lastPartnerLocationKey,
        `${location.pathname}${location.search}${location.hash}`,
      );
    }
  }, [partnerOpen, location.pathname, location.search, location.hash]);

  useEffect(() => {
    if (path !== "/" || workspacePreview) {
      setPersistentChecked(true);
      return;
    }

    const token = getSessionToken();
    if (!token) {
      setLastPartnerLocation(null);
      setPersistentChecked(true);
      return;
    }

    let actif = true;
    fetchProfile(token)
      .then(profile => {
        if (!actif) return;
        setLastPartnerLocation(profile?.role === "partenaire"
          ? localStorage.getItem(lastPartnerLocationKey)
          : null);
        setPersistentChecked(true);
      })
      .catch(error => {
        if (!actif) return;
        if (error?.status === 401) clearSessionToken(token);
        setPersistentChecked(true);
      });

    return () => { actif = false; };
  }, [path]);

  function closeAuth() {
    navigate(background, {
      replace: true,
      state: typeof background === "string" ? undefined : background.state,
      preventScrollReset: true,
    });
  }

  let routes;

  if (path === "/" && !publicOverride && persistentChecked && lastPartnerLocation) {
    routes = <Navigate to={lastPartnerLocation} replace />;
  } else if (path === "/admin" || path.startsWith("/admin/")) {
    routes = <RequireRole role="admin" render={() => <AdminRoutes />} />;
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
