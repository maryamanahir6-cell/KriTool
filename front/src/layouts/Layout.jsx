import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";

export default function Layout({ authOpen, workspaceOpen, onCloseWorkspace } = {}) {
  const { pathname, hash } = useLocation();
  const isHomePage = pathname === "/";
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0 });
  }, [pathname, hash]);

  return (
    <>
      <Navbar authOpen={authOpen} workspaceOpen={workspaceOpen} onCloseWorkspace={onCloseWorkspace} />
      <main
        id="kt-main"
        className={isHomePage ? undefined : "kt-main--interior"}
        tabIndex={-1}
      >
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
