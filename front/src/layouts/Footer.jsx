import { Link } from "react-router-dom";
import { Mail, Phone, MapPin } from "lucide-react";
import logoMark from "../assets/logoKritool.webp?no-inline";
import "./Footer.css";

const COLUMNS = [
  {
    title: "Explorer",
    links: [
      { label: "Toutes les annonces", to: "/explorer" },
      { label: "Catégories", to: "/categories" },
    ],
  },
  {
    title: "Partenaires",
    links: [
      { label: "Devenez partenaire", to: "/devenirPartenaire" },
      { label: "Publiez une annonce", to: "/annonce/nouvelle" },
      { label: "Mes annonces", to: "/mes-annonces" },
    ],
  },
  {
    title: "Aide",
    links: [
      { label: "Comment ça marche", to: "/commentCaMarche" },
      { label: "Nous Contacter", to: "/contact" },
      { label: "Conditions d'utilisation", to: "/Terms" },
      { label: "Questions fréquentes", to: "/faq" },
    ],
  },
];

function FooterBrand() {
  return (
    <div className="footer__brand">
      <Link to="/?public=1" className="logo">
        <span className="logo__icon" aria-hidden="true">
          <img className="logo__mark" src={logoMark} alt="" width={72} height={72} />
        </span>
        <span className="logo__text">
          <strong>KriTool</strong>
          <small>LOUEZ · CRÉEZ</small>
        </span>
      </Link>
      <p>
        Louez ou proposez du matériel de bricolage, de réparation et de
        jardinage près de chez vous, partout au Maroc.
      </p>
      <ul className="footer__contact">
        <li>
          <Mail size={16} /> contact@KriTool.ma
        </li>
        <li>
          <Phone size={16} /> +212 6 12 34 00 00
        </li>
        <li>
          <MapPin size={16} /> Tétouan, Maroc
        </li>
      </ul>
    </div>
  );
}

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer__inner">
        <FooterBrand />

        {COLUMNS.map((col) => (
          <div key={col.title} className="footer__col">
            <h3>{col.title}</h3>
            <ul>
              {col.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="footer__bottom">
        <p>© {year} KriTool. Tous droits réservés.</p>
      </div>
    </footer>
  );
}
