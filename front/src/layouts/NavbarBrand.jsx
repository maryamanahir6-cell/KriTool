import { Link } from "react-router-dom";
import logoMark from "../assets/logoKritool.webp?no-inline";
import "./NavbarBrand.css";

export default function NavbarBrand({ onClick }) {
  return (
    <Link to="/?public=1" className="kt-nav-brand" aria-label="KriTool, accueil" onClick={onClick}>
      <span className="kt-nav-brand__icon" aria-hidden="true">
        <img src={logoMark} alt="" width={24} height={24} />
      </span>
      <span className="kt-nav-brand__name">Kri<span>Tool</span></span>
    </Link>
  );
}
