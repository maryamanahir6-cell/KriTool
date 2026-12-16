import { Link } from "react-router-dom";
import video from "../../../assets/portefeuille-kritool.mp4";
import "../../partner/pages/SuiviPaiementsPage.css";

export default function BannierePaiements({ id, espace, destination, titre, description }) {
  return (
    <header className="pv-hero">
      <nav aria-label="Fil d’Ariane"><Link to={destination}>{espace}</Link> › Paiements</nav>
      <h1 id={id}>{titre}</h1>
      <p>{description}</p>
      <video className="pv-hero-video" src={video} autoPlay muted loop playsInline aria-hidden="true" />
    </header>
  );
}
