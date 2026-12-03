import { useLocation, useNavigate } from "react-router-dom";
import AuthRoutes from "./AuthRoutes";
import { AUTH_PATHS } from "./authPaths";
import ClientRoutes from "./ClientRoutes";
import NotFoundRoutes from "./NotFoundRoutes";
import PartnerRoutes from "./PartnerRoutes";
import PublicRoutes from "./PublicRoutes";

export default function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname.replace(/\/+$/, "").toLowerCase();
  const authOpen = AUTH_PATHS.has(currentPath);
  const background = authOpen
    ? (location.state?.authBackground ?? "/")
    : location;
  const backgroundPath =
    typeof background === "string" ? background : background.pathname;

  const isPublicRoute = backgroundPath === "/";
  const isClientRoute =
    backgroundPath === "/client/overview" ||
    backgroundPath === "/dashboard" ||
    backgroundPath.startsWith("/dashboard/");
  const isPartnerRoute =
    backgroundPath === "/partner" || backgroundPath.startsWith("/partner/");
  const isKnownRoute = isPublicRoute || isClientRoute || isPartnerRoute;

  const closeAuth = () => {
    navigate(background, {
      replace: true,
      state: background.state,
      preventScrollReset: true,
    });
  };

  return (
    <>
      {isPublicRoute && <PublicRoutes location={background} />}
      {isClientRoute && <ClientRoutes location={background} />}
      {isPartnerRoute && <PartnerRoutes location={background} />}
      {!isKnownRoute && <NotFoundRoutes location={background} />}
      {authOpen && (
        <AuthRoutes
          location={location}
          background={background}
          onClose={closeAuth}
        />
      )}
    </>
  );
}
