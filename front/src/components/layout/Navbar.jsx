import { useState, useEffect } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  Hammer,
  Search,
  Languages,
  ChevronDown,
  Moon,
  Sun,
  Bell,
  Menu,
  X,
} from "lucide-react";
import "./Navbar.css";

const LINKS = [
  { to: "/", label: "Accueil" },
  { to: "/explorer", label: "Explorer" },
  { to: "/categories", label: "Categories" },
  { to: "/commentCaMarche", label: "Comment Ca Marche?" },
  { to: "/devenirPartenir", label: "Devenir Partenaire" },
];

const LANGS = ["Fr", "En", "Ar"];

function Logo({ onClick }) {
  return (
    <Link to="/" className="logo" onClick={onClick}>
      <span className="logo__icon">
        <Hammer size={24} />
      </span>
      <span className="logo__text">
        <strong>KriTool</strong>
        <small>LOUEZ - CREEZ</small>
      </span>
    </Link>
  );
}

function LanguageMenu() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState("Fr");
  return (
    <div className="lang">
      <button
        className="icon-btn"
        onClick={() => setOpen(!lang)}
        aria-label="Changer de langue"
      >
        <Languages size={18} />
        <span className="lang__code">{lang}</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <ul className="lang__menu">
          {LANGS.map((l) => (
            <li key={l}>
              <button
                className={l === lang ? "lang__item is-selected" : "lang__item"}
                onClick={() => {
                  setLang(l);
                  setOpen(false);
                }}
              >
                {l}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem("theme" || "light"));
  const notifCount = 3; //a chercher
  //changer le theme dans tout les pages et garde le en memoire
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);
  const toggleTheme = () => setTheme(theme === "light" ? "dark" : "light");
  const closeMenu = () => setMenuOpen(false);
  const linkClass = ({ isActive }) =>
    isActive ? "nav-link active" : "nav-link";

  return (
    <header className="navbar">
      <div className="navbar__inner">
        <Logo onClick={closeMenu}></Logo>
        <nav className="navbar__links" aria-label="Navigation principale">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === "/"}
              className={linkClass}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="navbar__actions">
          {/* buton recherche */}
          <Link to="explorer" className="icon-btn" aria-label="Rechercher">
            <Search size={18}></Search>
          </Link>

          {/* menu des language */}
          <LanguageMenu></LanguageMenu>

          {/* Bouton clair sombre */}
          <button
            className="icon-btn"
            onClick={toggleTheme}
            aria-label="Changer le theme"
          >
            {theme === "light" ? (
              <Moon size={18}></Moon>
            ) : (
              <Sun size={18}></Sun>
            )}
          </button>

          {/* Notification */}
          <Link
            to="/notifications"
            className="icon-btn"
            aria-label="Notifications"
          >
            <Bell size={18}></Bell>
            {notifCount > 0 && <span className="badge">{notifCount}</span>}
          </Link>

          {/*inscription et connexion button */}
          <Link to="connexion" className="btn btn--outline hide-mobile">
            Log In
          </Link>
          <Link to="inscription" className="btn btn--primary hide-mobile">
            Sign Up
          </Link>

          <button
            className="icon-btn burger"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Ouvrir le menu"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="mobile-menu" aria-label="Menu Mobile">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === "/"}
              className={linkClass}
              onClick={closeMenu}
            >
              {l.label}
            </NavLink>
          ))}
          <div className="mobile-menu__auth">
            <Link to="connexion" className="btn btn--outline">
              Log In
            </Link>
            <Link to="inscription" className="btn btn--primary">
              Sign Up
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
