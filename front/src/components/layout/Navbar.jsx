import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Bell,
  ChevronDown,
  Languages,
  Menu,
  Moon,
  Search,
  X,
} from "lucide-react";
import logoMark from "../../assets/logoKritool.webp";
import "./Navbar.css";

const LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/explorer", label: "Explorer" },
  { to: "/categories", label: "Catégories" },
  { to: "/commentCaMarche", label: "Comment ça marche" },
  { to: "/devenirPartenir", label: "Devenir partenaire" },
];

function NavigationLinks({ onNavigate }) {
  return LINKS.map(({ to, label }) => (
    <NavLink
      key={to}
      to={to}
      end={to === "/"}
      className="jir-nav__link"
      onClick={onNavigate}
    >
      {label}
    </NavLink>
  ));
}

export default function Navbar() {
  const [openPath, setOpenPath] = useState(null);
  const { pathname } = useLocation();
  const menuOpen = openPath === pathname;
  const notificationCount = 3;

  useEffect(() => {
    document.documentElement.dataset.theme = "light";
  }, []);

  const closeMenu = () => setOpenPath(null);

  return (
    <header
      className="jir-nav"
      onKeyDown={(event) => {
        if (event.key === "Escape") closeMenu();
      }}
    >
      <div className="jir-nav__bar">
        <Link to="/" className="jir-nav__brand" onClick={closeMenu}>
          <span className="jir-nav__brand-icon" aria-hidden="true">
            <img src={logoMark} className="logo__mark" alt="" />
          </span>
          <span className="jir-nav__brand-text">
            <strong>KriTool</strong>
            <small>LOUEZ · CRÉEZ</small>
          </span>
        </Link>

        <nav className="jir-nav__desktop" aria-label="Navigation principale">
          <NavigationLinks />
        </nav>

        <div className="jir-nav__actions">
          <div className="jir-nav__tools">
            <Link
              to="/explorer"
              className="jir-nav__icon jir-nav__desktop-only"
              aria-label="Rechercher"
            >
              <Search size={21} />
            </Link>

            <label className="jir-nav__language jir-nav__desktop-only">
              <Languages size={19} aria-hidden="true" />
              <select defaultValue="FR" aria-label="Langue">
                <option value="FR">FR</option>
                <option value="EN">EN</option>
                <option value="AR">AR</option>
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </label>

            <button
              type="button"
              className="jir-nav__icon jir-nav__desktop-only"
              aria-label="Thème sombre à venir"
              title="Thème sombre à venir"
              disabled
            >
              <Moon size={21} />
            </button>

            <Link
              to="/dashboard/notifications"
              className="jir-nav__icon"
              onClick={closeMenu}
              aria-label={`Notifications (${notificationCount})`}
            >
              <Bell size={21} />
              <span className="jir-nav__badge" aria-hidden="true">
                {notificationCount}
              </span>
            </Link>
          </div>

          <div className="jir-nav__auth">
            <Link
              to="/connexion"
              className="jir-nav__login"
              onClick={closeMenu}
            >
              Connexion
            </Link>
            <Link
              to="/inscription"
              className="jir-nav__signup"
              onClick={closeMenu}
            >
              S’inscrire
            </Link>
          </div>

          <button
            type="button"
            className="jir-nav__icon jir-nav__toggle"
            onClick={() => setOpenPath(menuOpen ? null : pathname)}
            aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={menuOpen}
            aria-controls="jir-mobile-menu"
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      <div className="jir-nav__overlay" hidden={!menuOpen}>
        <button
          type="button"
          className="jir-nav__backdrop"
          onClick={closeMenu}
          aria-label="Fermer le menu"
          tabIndex={-1}
        />
        <nav
          id="jir-mobile-menu"
          className="jir-nav__panel"
          aria-label="Menu mobile"
        >
          <NavigationLinks onNavigate={closeMenu} />
        </nav>
      </div>
    </header>
  );
}
