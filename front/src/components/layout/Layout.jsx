import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";

export default function Layout() {
  return (
    <>
      <Navbar />
      <main id="kt-main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
