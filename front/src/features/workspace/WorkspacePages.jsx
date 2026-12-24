import { resoudreMediaPublic } from "../../shared/api/publicMedia";
import CodeEmailCard from "../auth/components/CodeEmailCard";
import "../client/pages/PaiementsClient.css";
import BannierePaiements from "./components/BannierePaiements";
import workshop from "../../assets/workshop.webp";
import { getSessionToken } from "../auth/sessionToken";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  Clock3,
  Eye,
  LayoutGrid,
  MapPin,
  Trash2,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Circle,
  ClipboardList,
  CreditCard,
  Heart,
  Package,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Star,
} from "lucide-react";

import { annulerReservation, chargerPaiementReservation, fetchDashboardData } from "../client/api/clientApi";
import {
  authorizeClientProfile,
  fetchClientProfile,
  getClientProfileVerification,
  sendClientProfileCode,
  updateClientProfile,
  verifyClientProfileCode,
} from "../auth/api/profileApi";
import { asset } from "../catalogue/catalogue.demo";
import { chargerAnnoncesPartenaire } from "../annonces/annonces.api";
import { workspacePreview } from "./demoConfig";
import {
  dateDemande,
  FenetreDemande,
  statutLibelles,
} from "../reservations/InterfaceDemandes";
import StateCard from "../client/components/StateCard";
import WelcomeBanner from "../client/components/WelcomeBanner";
import drill from "../../assets/drill.webp";
import saw from "../../assets/circular-saw.webp";
import sander from "../../assets/orbital-sander.webp";
import visaLogo from "../../assets/visa-logo.svg";
import mastercardLogo from "../../assets/Mastercard-logo.svg";

const pictures = { drill, saw, sander };
const money = new Intl.NumberFormat("fr-MA", {
  style: "currency",
  currency: "MAD",
});
const roleIsPartner = (role) => role === "partner";
const rentalUrl = (base, role, id) =>
  `${base}/${roleIsPartner(role) ? "demandes" : "reservations"}/${id}`;
const sampleTitle = {
  reservations: "Mes réservations",
  requests: "Demandes reçues",
  active: "Locations en cours",
  history: "Historique",
};
const statuses = {
  "En attente": "pending",
  Confirmée: "positive",
  "En cours": "active",
  Terminée: "positive",
  Refusée: "negative",
  Annulée: "negative",
  Expirée: "negative",
};
const clientProfileMock = {
  name: "Salma El Idrissi",
  initials: "SE",
  city: "Tétouan",
  email: "salma.elidrissi@example.ma",
  phone: "+212 6 23 45 67 89",
  category: "Bricolage",
  note: 4.7,
  reviews: [
    {
      id: "review-1",
      partner: "Atelier du Nord",
      equipment: "Perceuse-visseuse Bosch",
      comment:
        "Équipement en très bon état, retrait ponctuel et partenaire très professionnel.",
      note: 5,
    },
    {
      id: "review-2",
      partner: "Outils Tanger",
      equipment: "Scie circulaire Makita",
      comment:
        "Très bonne expérience. La scie était conforme à la description.",
      note: 4,
    },
    {
      id: "review-3",
      partner: "Jardin & Co",
      equipment: "Tondeuse électrique",
      comment:
        "Location simple, matériel propre et bien entretenu.",
      note: 5,
    },
  ],
};

export function WorkspaceButton({
  to,
  onClick,
  children,
  primary = false,
  type = "button",
  disabled = false,
}) {
  const className = `ws-btn${primary ? " ws-btn--primary" : ""}`;
  if (to)
    return (
      <Link className={className} to={to}>
        {children}
      </Link>
    );
  return (
    <button
      className={className}
      type={type}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function Page({ title, description, actions, children }) {
  return (
    <div className="ws-page">
      <header className="ws-heading">
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className="ws-actions">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

function Panel({ title, action, children }) {
  return (
    <section className="ws-panel">
      {(title || action) && (
        <header className="ws-panel-heading">
          {title && <h2>{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

function Empty({ children }) {
  return (
    <div className="ws-empty">
      <Package size={23} aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

function Feedback({ children }) {
  return children ? (
    <p className="ws-feedback" role="status">
      {children}
    </p>
  ) : null;
}



function Status({ children }) {
  return (
    <span className={`ws-status ws-status--${statuses[children] ?? "neutral"}`}>
      {children}
    </span>
  );
}

function useWorkspace() {
  const context = useOutletContext();
  const { snapshot, update } = context.demo;
  return {
    ...context,
    snapshot,
    update,
    matches: (text) =>
      text
        .toLocaleLowerCase()
        .includes(context.searchQuery.trim().toLocaleLowerCase()),
  };
}

const demoRentalDays = { "1042": 3, "1043": 4, "1040": 3 };
function rentalDays(row) { return row.days ?? demoRentalDays[row.id] ?? "—"; }
function shortPeriod(period) {
  const months = [
    ["janvier", "01"], ["février", "02"], ["fevrier", "02"], ["mars", "03"],
    ["avril", "04"], ["mai", "05"], ["juin", "06"], ["juillet", "07"],
    ["août", "08"], ["aout", "08"], ["septembre", "09"], ["octobre", "10"],
    ["novembre", "11"], ["décembre", "12"], ["decembre", "12"], ["dÃ©cembre", "12"],
  ];
  let result = String(period ?? "—").replace(/[–—]/g, "-");
  months.forEach(([name, number]) => {
    result = result.replace(new RegExp(`\\s+${name}\\b`, "i"), ` / ${number}`);
  });
  return result;
}
function rentalLogistics(row, index) {
  const values = String(row.logistics ?? "Retrait en main propre · Retour en main propre").split("·");
  const value = values[index]?.trim() || "À définir";
  return value.replace(/Retrait en main propre|Retour en main propre|Par main propre/gi, "Main propre").replace(/Par livraison/gi, "Livraison");
}

function clientReservationFromApi(row) {
  const debut = new Date(`${String(row.date_debut).slice(0, 10)}T00:00:00Z`);
  const fin = new Date(`${String(row.date_fin).slice(0, 10)}T00:00:00Z`);
  const jours = Math.round((fin.getTime() - debut.getTime()) / 86400000) + 1;
  const partenaire = [row.partenaire_prenom, row.partenaire_nom].filter(Boolean).join(" ");

  return {
    id: String(row.id),
    annonceId: String(row.annonce_id),
    objectName: row.objet_nom ?? "Équipement",
    owner: partenaire || row.partenaire_surnom || "Partenaire",
    photo: row.objet_photo,
    dateFin: row.date_fin,
    period: `${dateDemande(row.date_debut)} – ${dateDemande(row.date_fin)}`,
    days: Number.isFinite(jours) && jours > 0 ? jours : undefined,
    status: statutLibelles[row.statut] ?? row.statut,
    motifRefus: row.motif_refus ?? "",
    logistics: `${row.livraison_aller ? "Par livraison" : "Retrait en main propre"} · ${row.livraison_retour ? "Par livraison" : "Retour en main propre"}`,
    payment: "—",
    live: true,
    caution: Number(row.caution_montant) || 0,
    locationAmount: Number(row.prix_total) || 0,
    deliveryAmount: Number(row.frais_livraison) || 0,
    total: Number(row.prix_total) + Number(row.frais_livraison),
  };
}

function paymentAccessMessage(status) {
  switch (status) {
    case "en_attente":
      return "Cette réservation est encore en attente de confirmation. Vous pourrez payer dès qu’elle sera confirmée.";
    case "refusee":
      return "Cette réservation a été refusée. Le paiement n’est pas disponible.";
    case "annulee":
      return "Cette réservation a été annulée. Le paiement n’est pas disponible.";
    case "en_cours":
      return "Cette réservation est déjà en cours. Le lien de paiement n’est plus disponible.";
    case "terminee":
      return "Cette réservation est terminée. Le paiement n’est plus disponible.";
    default:
      return "Cette réservation n’est pas confirmée. Le paiement n’est pas disponible.";
  }
}

function ClientRentalList({
  rentals,
  workspace,
  onCancelReservation,
  annulationEnCours,
}) {
  const { snapshot, matches, update } = workspace;
  const [page, setPage] = useState(1);
  const [motifRefusSelectionne, setMotifRefusSelectionne] = useState(null);
  const rows = rentals
    .map((rental) => ({
      ...rental,
      equipment: snapshot.listings.find((item) => item.id === rental.listing),
    }))
    .filter((row) =>
      matches(`${row.objectName ?? row.equipment?.name ?? ""} ${row.owner} ${row.status}`),
    );

  const dernierePage = Math.max(1, Math.ceil(rows.length / 8));
  const pageCourante = Math.min(page, dernierePage);
  const visibles = rows.slice((pageCourante - 1) * 8, pageCourante * 8);
  if (!rows.length) return <Empty>Aucune réservation à afficher.</Empty>;
  return (
    <>
    <div className="ws-table ws-booking-list">
      <table className="ws-client-rentals-table ws-bookings-table">
        <thead>
          <tr>
            <th>Outil & partenaire</th>
            <th>Dates</th>
            <th>Retrait</th>
            <th>Retour</th>
            <th>Statut</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {visibles.map((row) => (
            <tr key={row.id}>
              <td>
                <div className="ws-booking-objet">
                  <PhotoPaiement photo={row.photo ?? row.equipment?.photo} />
                  <div>
                    <strong>{row.objectName ?? row.equipment?.name ?? "Équipement"}</strong>
                    <small>{row.owner} · #{row.id}</small>
                  </div>
                </div>
              </td>
              <td className="ws-booking-periode" data-label="Dates">
                <span><CalendarDays size={15} aria-hidden="true" /> {shortPeriod(row.period)}</span>
                <small><Clock3 size={14} aria-hidden="true" /> {rentalDays(row)} jour{rentalDays(row) > 1 ? "s" : ""}</small>
              </td>
              <td data-label="Retrait"><MapPin size={15} aria-hidden="true" /> {rentalLogistics(row, 0)}</td>
              <td data-label="Retour"><MapPin size={15} aria-hidden="true" /> {rentalLogistics(row, 1)}</td>
              <td><Status>{row.status}</Status></td>
              <td>
                {row.live ? (
                  <div className="ws-actions">
                    {row.annonceId ? (
                      <Link
                        className="ws-inline"
                        to={`/equipement/${row.annonceId}`}
                      >
                        <Eye size={15} aria-hidden="true" /> Voir détails
                      </Link>
                    ) : (
                      <span className="ws-muted">—</span>
                    )}
                    {row.status === "Confirmée" && (
                      <Link className="ws-inline" to={`/dashboard/payments?reservation=${encodeURIComponent(row.id)}`}>
                        <CreditCard size={15} aria-hidden="true" /> Voir le paiement
                      </Link>
                    )}
                    {row.status === "Refusée" && (
                      <button
                        className="ws-inline ws-text-button"
                        type="button"
                        onClick={() =>
                          setMotifRefusSelectionne({
                            id: row.id,
                            motif: row.motifRefus,
                          })
                        }
                      >
                        Voir le motif du refus
                      </button>
                    )}
                    {row.status === "En attente" && (
                      <button
                        className="ws-inline ws-text-button"
                        type="button"
                        disabled={annulationEnCours !== null}
                        onClick={() => onCancelReservation(row.id)}
                      >
                        {annulationEnCours === row.id
                          ? "Annulation…"
                          : <><Trash2 size={15} aria-hidden="true" /> Annuler</>}
                      </button>
                    )}
                  </div>
                ) : row.status === "En attente" ? (
                  <button
                    className="ws-inline ws-text-button"
                    type="button"
                    onClick={() =>
                      update((data) => ({
                        ...data,
                        rentals: data.rentals.map((item) =>
                          item.id === row.id
                            ? { ...item, status: "Annulée" }
                            : item,
                        ),
                      }))
                    }
                  >
                    Annuler
                  </button>
                ) : (
                  <span className="ws-muted">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {motifRefusSelectionne && (
        <FenetreDemande
          titre={`Motif du refus · réservation #${motifRefusSelectionne.id}`}
          occupe={false}
          fermer={() => setMotifRefusSelectionne(null)}
        >
          <p>
            {motifRefusSelectionne.motif || "Aucun motif n’a été renseigné."}
          </p>
          <form method="dialog" className="ws-actions">
            <button className="ws-btn" type="submit">
              Fermer
            </button>
          </form>
        </FenetreDemande>
      )}
    </div>
    <nav className="ws-booking-pages" aria-label="Pages des réservations">
      <span>{rows.length} réservation{rows.length > 1 ? "s" : ""} au total</span>
      <button type="button" className="ws-btn" disabled={pageCourante <= 1} onClick={() => setPage(pageCourante - 1)}>Précédent</button>
      <strong aria-current="page">{pageCourante} / {dernierePage}</strong>
      <button type="button" className="ws-btn" disabled={pageCourante >= dernierePage} onClick={() => setPage(pageCourante + 1)}>Suivant</button>
    </nav>
    </>
  );
}

function RentalList({
  rentals,
  workspace,
  onCancelReservation,
  annulationEnCours,
}) {
  if (!roleIsPartner(workspace.role))
    return (
      <ClientRentalList
        rentals={rentals}
        workspace={workspace}
        onCancelReservation={onCancelReservation}
        annulationEnCours={annulationEnCours}
      />
    );
  const { snapshot, base, role, matches } = workspace;
  const rows = rentals
    .map((rental) => ({
      ...rental,
      equipment: snapshot.listings.find((item) => item.id === rental.listing),
    }))
    .filter((row) =>
      matches(
        `${row.equipment?.name ?? ""} ${row.renter} ${row.owner} ${row.status}`,
      ),
    );

  if (!rows.length) return <Empty>Aucune location à afficher.</Empty>;
  return (
    <div className="ws-table">
      <table>
        <thead>
          <tr>
            <th>Équipement</th>
            <th>{roleIsPartner(role) ? "Client" : "Partenaire"}</th>
            <th>Période</th>
            <th>Statut</th>
            <th>Dossier</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>
                <strong>{row.equipment?.name ?? "Équipement"}</strong>
                <small>Réservation #{row.id}</small>
              </td>
              <td>{roleIsPartner(role) ? row.renter : row.owner}</td>
              <td>{row.period}</td>
              <td>
                <Status>{row.status}</Status>
              </td>
              <td>
                <Link className="ws-inline" to={rentalUrl(base, role, row.id)}>
                  Consulter <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PartnerOverview() {
  const workspace = useWorkspace();
  const { snapshot, base, userName } = workspace;
  const navigate = useNavigate();
  const [catalogue, setCatalogue] = useState({
    data: [],
    loading: !workspacePreview,
    error: "",
  });

  useEffect(() => {
    if (workspacePreview) return;
    const controller = new AbortController();
    chargerAnnoncesPartenaire(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted)
          setCatalogue({ data, loading: false, error: "" });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setCatalogue({ data: [], loading: false, error: error.message });
      });
    return () => controller.abort();
  }, []);

  const listings = workspacePreview
    ? snapshot.listings
        .filter((item) => !item.archived)
        .map((item) => ({
          annonce_id: item.id,
          nom: item.name,
          ville: item.city,
          prix_par_jour: item.price,
          photo_url: pictures[item.image],
        }))
    : catalogue.data.filter((item) => item.statut === "active");
  const count = (status) =>
    workspacePreview
      ? snapshot.rentals.filter((rental) => rental.status === status).length
      : "—";
  const stats = [
    [
      "Annonces actives",
      catalogue.loading || catalogue.error ? "—" : listings.length,
      Package,
      "green",
    ],
    ["Demandes en attente", count("En attente"), ClipboardList, "orange"],
    ["Locations en cours", count("En cours"), CalendarDays, "blue"],
    ["Locations terminées", count("Terminée"), ShieldCheck, "slate"],
  ];

  return (
    <div className="overview-page atelier-overview">
      <WelcomeBanner
        heading={`Bonjour, ${userName}`}
        actionLabel="Ajouter un équipement"
        description="Retrouvez vos annonces et suivez vos demandes de location."
        onNewReservation={() => navigate(`${base}/ajouter-annonce`)}
      />
      <div className="stats-grid atelier-stats">
        {stats.map(([title, value, icon, variant]) => (
          <StateCard key={title} {...{ title, value, icon, variant }} />
        ))}
      </div>
      <div className="atelier-summary-grid">
        <Panel
          title="Demandes récentes"
          action={
            <Link className="ws-inline" to={`${base}/demandes`}>
              Voir les demandes <ArrowRight size={16} />
            </Link>
          }
        >
          {workspacePreview ? (
            <RentalList
              rentals={snapshot.rentals.slice(0, 2)}
              workspace={workspace}
            />
          ) : (
            <Empty>
              Les données de demandes et de locations ne sont pas encore reliées
              à ce tableau de bord.
            </Empty>
          )}
        </Panel>
        <Panel
          title="Annonces actives"
          action={
            <Link className="ws-inline" to={`${base}/annonces`}>
              Voir toutes <ArrowRight size={16} />
            </Link>
          }
        >
          {catalogue.loading ? (
            <p role="status">Chargement des annonces…</p>
          ) : catalogue.error ? (
            <p role="alert">{catalogue.error}</p>
          ) : listings.length === 0 ? (
            <Empty>Aucune annonce active.</Empty>
          ) : (
            <ul className="atelier-listing-summary">
              {listings.slice(0, 4).map((item) => (
                <li key={item.annonce_id}>
                  <span className="atelier-thumb">
                    {item.photo_url ? (
                      <img src={item.photo_url} alt="" loading="lazy" />
                    ) : (
                      <Package size={24} aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <strong>{item.nom}</strong>
                    <small>
                      {item.ville} · {money.format(item.prix_par_jour)} / jour
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      {workspacePreview }
    </div>
  );
}

export function RentalsPage({ section }) {
  const workspace = useWorkspace();
  const { snapshot, role } = workspace;
  const partenaire = roleIsPartner(role);
  const realClient = !partenaire && !workspacePreview;
  const [reservationsApi, setReservationsApi] = useState(null);
  const [erreurReservations, setErreurReservations] = useState("");
  const [erreurAnnulation, setErreurAnnulation] = useState("");
  const [annulationEnCours, setAnnulationEnCours] = useState(null);
  const [rechargementReservations, setRechargementReservations] = useState(0);
  const [localFilter, setLocalFilter] = useState("Toutes");
  const [periode, setPeriode] = useState("toutes");
  const [params, setParams] = useSearchParams();
  const historiquePartenaire = partenaire && section === "history";
  const utiliseUrl = partenaire && section === "requests";
  const statut = params.get("statut") ?? "";
  const filtreUrl = Object.hasOwn(statutLibelles, statut)
    ? statutLibelles[statut]
    : "Toutes";
  const filter = historiquePartenaire
    ? "Terminée"
    : utiliseUrl || (!partenaire && params.has("statut"))
      ? filtreUrl
      : localFilter;

  useEffect(() => {
    if (!realClient) return undefined;
    const controller = new AbortController();
    setReservationsApi(null);
    setErreurReservations("");

    fetchDashboardData({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setReservationsApi(
            Array.isArray(data?.reservations)
              ? data.reservations.map(clientReservationFromApi)
              : [],
          );
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setErreurReservations(
            cause instanceof Error
              ? cause.message
              : "Impossible de charger vos réservations.",
          );
        }
      });

    return () => controller.abort();
  }, [realClient, rechargementReservations]);

  function setFilter(label) {
    if (!utiliseUrl) {
      setLocalFilter(label);
      if (!partenaire && params.has("statut")) {
        const suivant = new URLSearchParams(params);
        suivant.delete("statut");
        setParams(suivant, { replace: true });
      }
      return;
    }
    const suivant = new URLSearchParams(params);
    const code = Object.keys(statutLibelles).find(
      (cle) => statutLibelles[cle] === label,
    );
    if (code) suivant.set("statut", code);
    else suivant.delete("statut");
    setParams(suivant, { replace: true });
  }

  async function annulerReservationClient(id) {
    if (!window.confirm("Voulez-vous vraiment annuler cette réservation ?")) {
      return;
    }

    setAnnulationEnCours(id);
    setErreurAnnulation("");
    try {
      await annulerReservation(id);
      setRechargementReservations((value) => value + 1);
    } catch (cause) {
      if (cause?.status === 409) {
        setRechargementReservations((value) => value + 1);
      }
      setErreurAnnulation(
        cause?.status === 409
          ? "Cette demande a déjà été traitée. Son statut a été actualisé."
          : cause instanceof Error
            ? cause.message
            : "Impossible d’annuler cette réservation.",
      );
    } finally {
      setAnnulationEnCours(null);
    }
  }

  const options =
    section === "active"
      ? ["En cours", "Confirmée"]
      : section === "history"
        ? ["Terminée", "Refusée"]
        : [
            "Toutes",
            "En attente",
            "Confirmée",
            "En cours",
            "Terminée",
            "Refusée",
            "Annulée",
            "Expirée",
          ];
  const filterOptions = options;
  const reservations = realClient ? reservationsApi ?? [] : snapshot.rentals;
  const aujourdhui = new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Casablanca" }).format(new Date());
  const rows = reservations.filter(
    (item) =>
      options.includes(item.status) &&
      (filter === "Toutes" || item.status === filter) &&
      (periode === "toutes" || (periode === "avenir" ? item.dateFin >= aujourdhui : item.dateFin < aujourdhui)),
  );

  if (!partenaire && section === 'reservations') {
    const filtresRapides = [
      ['Toutes', LayoutGrid], ['En attente', Clock3], ['Confirmée', CheckCircle2],
      ['En cours', CalendarDays], ['Terminée', ClipboardList],
    ];
    const autres = filterOptions.filter(statut => !filtresRapides.some(([libelle]) => libelle === statut));
    return (
      <div className="ws-bookings-page">
        <header className="ws-bookings-banner" style={{ '--booking-photo': 'url(' + workshop + ')' }}>
          <span className="ws-bookings-banner__icon"><CalendarDays size={28} aria-hidden="true" /></span>
          <div><h1>Mes réservations</h1><p>Suivez vos locations, leurs dates et leur statut.</p></div>
        </header>
        <section className="ws-bookings-panel" aria-label="Liste des réservations">
          <div className="ws-bookings-filters">
            <div className="ws-bookings-statuses" role="group" aria-label="Statut de la réservation">
              {filtresRapides.map(([libelle, Icon]) => <button key={libelle} type="button" aria-pressed={filter === libelle} onClick={() => setFilter(libelle)}>
                <Icon size={16} aria-hidden="true" /> {libelle === 'Confirmée' || libelle === 'Terminée' ? libelle + 's' : libelle}
              </button>)}
              {autres.length > 0 && <select aria-label="Autres statuts" value={autres.includes(filter) ? filter : ''} onChange={event => setFilter(event.target.value || 'Toutes')}>
                <option value="">Autres statuts</option>{autres.map(libelle => <option key={libelle}>{libelle}</option>)}
              </select>}
            </div>
            {realClient && <label className="ws-bookings-date"><CalendarDays size={16} aria-hidden="true" />
              <select aria-label="Période de réservation" value={periode} onChange={event => setPeriode(event.target.value)}>
                <option value="toutes">Toutes les dates</option><option value="avenir">En cours et à venir</option><option value="passees">Dates passées</option>
              </select>
            </label>}
          </div>
          {erreurAnnulation && <p role="alert" className="ws-error">{erreurAnnulation}</p>}
          {erreurReservations ? <p role="alert" className="ws-error">{erreurReservations}</p>
            : realClient && reservationsApi === null ? <p className="ws-muted" role="status">Chargement des réservations…</p>
              : <ClientRentalList key={filter + ':' + periode} rentals={rows} workspace={workspace}
                onCancelReservation={annulerReservationClient} annulationEnCours={annulationEnCours} />}
        </section>
      </div>
    );
  }

  return (
    <Page
      title={sampleTitle[section]}
      description={
        historiquePartenaire
          ? undefined
          : partenaire
            ? "Consultez les demandes et suivez les remises et les retours de matériel."
            : "Retrouvez les dates, le statut et les actions de chaque location."
      }
      actions={
        !partenaire ? (
          <WorkspaceButton to="/" primary>
            <Search size={17} /> Rechercher un outil
          </WorkspaceButton>
        ) : null
      }
    >
      <Panel
        title={historiquePartenaire ? "Locations terminées" : "Locations"}
        action={
          !historiquePartenaire && (
            <label className="ws-filter">
              Statut
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                {[...new Set(["Toutes", ...filterOptions])].map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
          )
        }
      >
        {realClient && reservationsApi === null && !erreurReservations ? (
          <p role="status" className="ws-muted">Chargement des réservations…</p>
        ) : erreurReservations ? (
          <p role="alert" className="ws-error">{erreurReservations}</p>
        ) : (
          <>
            {erreurAnnulation && (
              <p role="alert" className="ws-error">{erreurAnnulation}</p>
            )}
            <RentalList
              rentals={rows}
              workspace={workspace}
              onCancelReservation={annulerReservationClient}
              annulationEnCours={annulationEnCours}
            />
          </>
        )}
      </Panel>
    </Page>
  );
}

function updateRental(update, id, patch) {
  update((data) => ({
    ...data,
    rentals: data.rentals.map((entry) =>
      entry.id === id ? { ...entry, ...patch } : entry,
    ),
  }));
}

function ClientPaymentPanel({ item, equipment }) {
  const [paid, setPaid] = useState(item.payment === "Effectué");
  const [method, setMethod] = useState("card");
  function submit(event) {
    event.preventDefault();
    setPaid(true);
  }
  return (
    <Panel
      title="Paiement de la location"
      action={
        <span className={`ws-payment ws-payment--${paid ? "done" : "pending"}`}>
          {paid ? <CheckCircle2 size={15} /> : <Circle size={15} />}{" "}
          {paid ? "Effectué" : "À effectuer"}
        </span>
      }
    >
      <div className="ws-payment-progress">
        <span className={paid ? "is-done" : "is-current"}>1. Demande</span>
        <i />
        <span className={paid ? "is-done" : "is-current"}>2. Paiement</span>
        <i />
        <span className={paid ? "is-done" : ""}>3. Confirmé</span>
      </div>
      {paid ? (
        <div className="ws-payment-success">
          <CheckCircle2 size={22} />
          <div>
            <strong>Paiement enregistré</strong>
            <p>
              Votre paiement de{" "}
              {money.format(item.total ?? equipment?.price ?? 0)} est marqué
              comme effectué dans cette interface.
            </p>
          </div>
        </div>
      ) : (
        <form className="ws-form ws-payment-form" onSubmit={submit}>
          <p className="ws-muted">
            Montant à payer :{" "}
            <strong>{money.format(item.total ?? equipment?.price ?? 0)}</strong>
          </p>
          <label>
            Mode de paiement
            <select
              value={method}
              onChange={(event) => setMethod(event.target.value)}
            >
              <option value="card">Carte bancaire</option>
              <option value="online">Paiement en ligne</option>
              <option value="hand">Paiement en main propre</option>
            </select>
          </label>
          {method !== "hand" && (
            <label>
              Numéro de carte
              <input
                inputMode="numeric"
                placeholder="•••• •••• •••• ••••"
                required
              />
            </label>
          )}
          <div className="ws-actions">
            <WorkspaceButton primary type="submit">
              <CreditCard size={16} /> Marquer comme payé
            </WorkspaceButton>
          </div>
        </form>
      )}
    </Panel>
  );
}

export function RentalPage() {
  const { rentalId } = useParams();
  const { snapshot, update, role, base } = useWorkspace();
  const [feedback, setFeedback] = useState("");
  const [decision, setDecision] = useState(null);
  const item = snapshot.rentals.find((row) => row.id === rentalId);
  const equipment = snapshot.listings.find((row) => row.id === item?.listing);
  const partner = roleIsPartner(role);
  const back = `${base}/${partner ? "demandes" : "reservations"}`;

  if (!item)
    return (
      <Page
        title="Réservation introuvable"
        actions={
          <WorkspaceButton to={back}>Retour aux locations</WorkspaceButton>
        }
      />
    );
  const canCancel = ["En attente", "Confirmée"].includes(item.status);
  const showContacts = ["Confirmée", "En cours", "Terminée"].includes(
    item.status,
  );

  function change(patch, text) {
    updateRental(update, item.id, patch);
    setDecision(null);
    setFeedback(text);
  }

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (decision === "return") {
      change(
        {
          status: "Terminée",
          condition: form.get("condition"),
          deposit: form.get("deposit"),
        },
        "Retour enregistré.",
      );
    } else {
      change(
        {
          status: decision === "refuse" ? "Refusée" : "Annulée",
          reason: form.get("reason").trim(),
        },
        "Le dossier a été mis à jour.",
      );
    }
  }

  return (
    <Page
      title={equipment?.name ?? "Dossier de réservation"}
      description={`Réservation #${item.id} · ${item.period}`}
      actions={
        <WorkspaceButton to={back}>Retour aux locations</WorkspaceButton>
      }
    >
      <Feedback>{feedback}</Feedback>
      <div className="ws-grid">
        <Panel
          title="Suivi de la location"
          action={<Status>{item.status}</Status>}
        >
          <dl className="ws-facts">
            <div>
              <dt>Période</dt>
              <dd>{item.period}</dd>
            </div>
            <div>
              <dt>Caution</dt>
              <dd>
                {money.format(equipment?.caution ?? 0)} · {item.deposit}
              </dd>
            </div>
            <div>
              <dt>Mode de remise</dt>
              <dd>Retrait chez le partenaire</dd>
            </div>
            <div>
              <dt>Mode de retour</dt>
              <dd>Retour au point de retrait</dd>
            </div>
            {item.condition && (
              <div>
                <dt>État au retour</dt>
                <dd>{item.condition}</dd>
              </div>
            )}
            {item.reason && (
              <div>
                <dt>Motif</dt>
                <dd>{item.reason}</dd>
              </div>
            )}
          </dl>
        </Panel>
        <Panel title={partner ? "Client" : "Partenaire"}>
          <p>{partner ? item.renter : item.owner}</p>
          {showContacts ? (
            <p className="ws-muted">
              Coordonnées de démonstration · contact@example.test
            </p>
          ) : (
            <p className="ws-muted">
              Les coordonnées deviennent visibles après confirmation.
            </p>
          )}
          {partner && (
            <WorkspaceButton to={`${back}/${item.id}/client`}>
              Voir la fiche client
            </WorkspaceButton>
          )}
        </Panel>
      </div>
      <Panel title="Actions">
        <div className="ws-actions">
          {partner && item.status === "En attente" && (
            <>
              <WorkspaceButton
                primary
                onClick={() =>
                  change({ status: "Confirmée" }, "Demande acceptée.")
                }
              >
                Accepter la demande
              </WorkspaceButton>
              <WorkspaceButton onClick={() => setDecision("refuse")}>
                Refuser
              </WorkspaceButton>
            </>
          )}
          {partner && item.status === "Confirmée" && (
            <WorkspaceButton
              primary
              onClick={() =>
                change(
                  { status: "En cours", deposit: "Remise" },
                  "Remise et caution enregistrées.",
                )
              }
            >
              Confirmer la remise
            </WorkspaceButton>
          )}
          {partner && item.status === "En cours" && (
            <WorkspaceButton primary onClick={() => setDecision("return")}>
              Enregistrer le retour
            </WorkspaceButton>
          )}
          {canCancel && (
            <WorkspaceButton onClick={() => setDecision("cancel")}>
              Annuler la réservation
            </WorkspaceButton>
          )}
          {!partner && item.status === "Terminée" && (
            <WorkspaceButton primary to={`${base}/reviews?rental=${item.id}`}>
              <Star size={16} /> Donner un avis
            </WorkspaceButton>
          )}
          {!partner && (
            <WorkspaceButton to={`${base}/messages?rental=${item.id}`}>
              Envoyer un message
            </WorkspaceButton>
          )}
          <WorkspaceButton to={`${base}/claims?rental=${item.id}`}>
            Déposer une réclamation
          </WorkspaceButton>
        </div>
        {decision && (
          <form className="ws-form ws-inline-form" onSubmit={submit}>
            {decision === "return" ? (
              <div className="ws-grid">
                <label>
                  État au retour
                  <select name="condition">
                    <option>État initial</option>
                    <option>Endommagé</option>
                    <option>Non rendu</option>
                  </select>
                </label>
                <label>
                  Caution
                  <select name="deposit">
                    <option>Restituée</option>
                    <option>Retenue</option>
                    <option>En litige</option>
                  </select>
                </label>
              </div>
            ) : (
              <label>
                Motif de la décision
                <textarea name="reason" rows={3} required={partner} />
              </label>
            )}
            <div className="ws-actions">
              <WorkspaceButton type="submit" primary>
                Confirmer
              </WorkspaceButton>
              <WorkspaceButton onClick={() => setDecision(null)}>
                Fermer
              </WorkspaceButton>
            </div>
          </form>
        )}
      </Panel>
      {!partner && <ClientPaymentPanel item={item} equipment={equipment} />}
    </Page>
  );
}

export function ClientProfilePage() {
  const { rentalId } = useParams();
  const { snapshot, base } = useWorkspace();
  const item = snapshot.rentals.find((row) => row.id === rentalId);
  return (
    <Page
      title="Fiche client"
      actions={
        <WorkspaceButton to={`${base}/demandes/${rentalId}`}>
          Retour à la demande
        </WorkspaceButton>
      }
    >
      <Panel title={item?.renter ?? "Profil indisponible"}>
        {item ? (
          <dl className="ws-facts">
            <div>
              <dt>Ville</dt>
              <dd>Tétouan</dd>
            </div>
            <div>
              <dt>Avis</dt>
              <dd>4,8 / 5</dd>
            </div>
            <div>
              <dt>Locations terminées</dt>
              <dd>12</dd>
            </div>
          </dl>
        ) : (
          <Empty>Ce profil n’est pas disponible.</Empty>
        )}
      </Panel>
    </Page>
  );
}

function ListingCard({ item, children }) {
  return (
    <article className="ws-listing">
      <div className="ws-listing-image">
        <img src={pictures[item.image] ?? drill} alt="" loading="lazy" />
      </div>
      <div className="ws-listing-body">
        <small>
          {item.category} · {item.city}
        </small>
        <h2>{item.name}</h2>
        <p>
          <strong>{money.format(item.price)}</strong> / jour
        </p>
        <div className="ws-actions">{children}</div>
      </div>
    </article>
  );
}

export function ListingsPage() {
  const { snapshot, update, base, matches } = useWorkspace();
  const [archived, setArchived] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [confirm, setConfirm] = useState("");
  const listings = snapshot.listings.filter(
    (item) =>
      item.archived === archived &&
      matches(`${item.name} ${item.city} ${item.category}`),
  );

  function toggle(id) {
    update((data) => ({
      ...data,
      listings: data.listings.map((item) =>
        item.id === id ? { ...item, archived: !item.archived } : item,
      ),
    }));
    setFeedback(
      archived
        ? "Annonce remise en ligne dans la maquette."
        : "Annonce archivée dans la maquette.",
    );
    setConfirm("");
  }

  return (
    <Page
      title="Mes annonces"
      description="Modifiez vos tarifs et organisez votre catalogue."
      actions={
        <WorkspaceButton primary to={`${base}/ajouter-annonce`}>
          <Plus size={18} /> Ajouter un équipement
        </WorkspaceButton>
      }
    >
      <Feedback>{feedback}</Feedback>
      <div className="ws-tabs" aria-label="État des annonces">
        <button
          type="button"
          aria-pressed={!archived}
          onClick={() => {
            setArchived(false);
            setConfirm("");
          }}
        >
          Actives
        </button>
        <button
          type="button"
          aria-pressed={archived}
          onClick={() => {
            setArchived(true);
            setConfirm("");
          }}
        >
          Archivées
        </button>
      </div>
      {listings.length ? (
        <div className="ws-card-grid">
          {listings.map((item) => (
            <ListingCard key={item.id} item={item}>
              {archived ? (
                <WorkspaceButton onClick={() => toggle(item.id)}>
                  Réactiver
                </WorkspaceButton>
              ) : (
                <>
                  <WorkspaceButton to={`${base}/annonces/${item.id}/modifier`}>
                    Modifier
                  </WorkspaceButton>
                  {confirm === item.id ? (
                    <>
                      <WorkspaceButton onClick={() => toggle(item.id)}>
                        Confirmer l’archivage
                      </WorkspaceButton>
                      <WorkspaceButton onClick={() => setConfirm("")}>
                        Annuler
                      </WorkspaceButton>
                    </>
                  ) : (
                    <WorkspaceButton onClick={() => setConfirm(item.id)}>
                      Archiver
                    </WorkspaceButton>
                  )}
                </>
              )}
            </ListingCard>
          ))}
        </div>
      ) : (
        <Panel>
          <Empty>Aucune annonce à afficher dans cet onglet.</Empty>
        </Panel>
      )}
    </Page>
  );
}

export function EditListingPage() {
  const { listingId } = useParams();
  const { snapshot, update, base } = useWorkspace();
  const navigate = useNavigate();
  const item = snapshot.listings.find((listing) => listing.id === listingId);

  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (!values.name.trim() || !values.city.trim() || !values.category.trim())
      return;
    const patch = {
      name: values.name.trim(),
      city: values.city.trim(),
      category: values.category.trim(),
      price: Number(values.price),
      caution: Number(values.caution),
    };
    update((data) => ({
      ...data,
      listings: data.listings.map((listing) =>
        listing.id === listingId ? { ...listing, ...patch } : listing,
      ),
    }));
    navigate(`${base}/annonces`);
  }

  return (
    <Page
      title="Modifier une annonce"
      actions={
        <WorkspaceButton to={`${base}/annonces`}>
          Retour aux annonces
        </WorkspaceButton>
      }
    >
      {item ? (
        <Panel title={item.name}>
          <form className="ws-form" onSubmit={submit}>
            <div className="ws-grid">
              <label>
                Nom
                <input
                  name="name"
                  defaultValue={item.name}
                  required
                  maxLength={120}
                />
              </label>
              <label>
                Catégorie
                <input
                  name="category"
                  defaultValue={item.category}
                  required
                  maxLength={80}
                />
              </label>
              <label>
                Ville
                <input
                  name="city"
                  defaultValue={item.city}
                  required
                  maxLength={80}
                />
              </label>
              <label>
                Prix par jour (MAD)
                <input
                  name="price"
                  type="number"
                  min="0.01"
                  step="0.01"
                  defaultValue={item.price}
                  required
                />
              </label>
              <label>
                Caution (MAD)
                <input
                  name="caution"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={item.caution}
                  required
                />
              </label>
            </div>
            <div className="ws-actions">
              <WorkspaceButton type="submit" primary>
                Enregistrer les modifications
              </WorkspaceButton>
            </div>
          </form>
        </Panel>
      ) : (
        <Panel>
          <Empty>Annonce introuvable.</Empty>
        </Panel>
      )}
    </Page>
  );
}

export function FavoritesPage() {
  const { snapshot, update, matches } = useWorkspace();
  const [selected, setSelected] = useState("");
  const favorites = snapshot.listings.filter(
    (item) =>
      snapshot.favorites.includes(item.id) &&
      !item.archived &&
      matches(`${item.name} ${item.city}`),
  );
  const detail = favorites.find((item) => item.id === selected);
  return (
    <Page
      title="Favoris"
      description="Retrouvez les équipements que vous avez enregistrés."
      actions={
        <WorkspaceButton to="/" primary>
          <Search size={17} /> Explorer les annonces
        </WorkspaceButton>
      }
    >
      {detail && (
        <Panel
          title={detail.name}
          action={
            <WorkspaceButton onClick={() => setSelected("")}>
              Fermer la fiche
            </WorkspaceButton>
          }
        >
          <dl className="ws-facts">
            <div>
              <dt>Localisation</dt>
              <dd>{detail.city}</dd>
            </div>
            <div>
              <dt>Tarif journalier</dt>
              <dd>{money.format(detail.price)}</dd>
            </div>
            <div>
              <dt>Caution</dt>
              <dd>{money.format(detail.caution)}</dd>
            </div>
          </dl>
        </Panel>
      )}
      {favorites.length ? (
        <div className="ws-card-grid">
          {favorites.map((item) => (
            <ListingCard key={item.id} item={item}>
              <WorkspaceButton onClick={() => setSelected(item.id)}>
                Voir la fiche
              </WorkspaceButton>
              <WorkspaceButton
                onClick={() =>
                  update((data) => ({
                    ...data,
                    favorites: data.favorites.filter((id) => id !== item.id),
                  }))
                }
              >
                <Heart size={16} /> Retirer des favoris
              </WorkspaceButton>
            </ListingCard>
          ))}
        </div>
      ) : (
        <Panel>
          <Empty>Aucun équipement favori à afficher.</Empty>
        </Panel>
      )}
    </Page>
  );
}

export function MessagesPage() {
  const { role, snapshot, update, matches } = useWorkspace();
  const [feedback, setFeedback] = useState("");
  const participant = roleIsPartner(role) ? "Salma E." : "Atelier du Nord";
  const [query] = useSearchParams();
  const rentalId = query.get("rental") ?? "1042";
  const rental = snapshot.rentals.find((item) => item.id === rentalId);
  const listing = snapshot.listings.find((item) => item.id === rental?.listing);
  const messages = snapshot.messages.filter(
    (message) =>
      (message.rental ?? "1042") === rentalId && matches(message.text),
  );

  function send(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = new FormData(form).get("message").trim();
    if (!text) return;
    const time = new Date().toLocaleTimeString("fr-MA", {
      hour: "2-digit",
      minute: "2-digit",
    });
    update((data) => ({
      ...data,
      messages: [
        ...data.messages,
        { id: crypto.randomUUID(), rental: rentalId, text, role, time },
      ],
    }));
    form.reset();
    setFeedback("Message ajouté à la conversation de démonstration.");
  }

  return (
    <Page
      title="Messages"
      description="Échangez à propos d’une demande ou d’une location."
    >
      <Panel title={participant}>
        <p className="ws-muted">
          {listing?.name ?? "Conversation de démonstration"}
        </p>
        <div className="ws-messages">
          {messages.map((message) => (
            <article
              className={
                message.role === role
                  ? "ws-message ws-message--mine"
                  : "ws-message"
              }
              key={message.id}
            >
              <small>
                {message.role === role ? "Vous" : participant} · {message.time}
              </small>
              <p>{message.text}</p>
            </article>
          ))}
        </div>
        {messages.length === 0 && <Empty>Aucun message à afficher.</Empty>}
        <Feedback>{feedback}</Feedback>
        <form className="ws-form ws-inline-form" onSubmit={send}>
          <label>
            Votre message
            <textarea name="message" required rows={3} maxLength={2000} />
          </label>
          <div className="ws-actions">
            <WorkspaceButton primary type="submit">
              Envoyer le message <ArrowRight size={17} />
            </WorkspaceButton>
          </div>
        </form>
      </Panel>
    </Page>
  );
}

function FormPage({ kind }) {
  const { snapshot, role, update } = useWorkspace();
  const [feedback, setFeedback] = useState("");
  const [requested] = useSearchParams();
  const settings = snapshot.profiles[role] ?? {};
  const availableRentals = snapshot.rentals.filter(
    (item) =>
      kind !== "review" ||
      (item.status === "Terminée" &&
        !snapshot.reviews.some(
          (review) => review.role === role && review.rental === item.id,
        )),
  );
  const titles = {
    review: "Avis",
    claim: "Réclamations",
    settings: "Paramètres",
  };
  const descriptions = {
    review: "Partagez votre expérience après une location terminée.",
    claim: "Présentez le problème et associez-le au dossier concerné.",
    settings: "Gérez vos préférences et les informations de votre profil.",
  };
  const formId = `ws-form-${kind}`;
  const hasChoices = kind === "settings" || availableRentals.length > 0;

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (kind === "claim") {
      const { attachment, ...fields } = values;
      update((data) => ({
        ...data,
        claims: [
          ...data.claims,
          {
            ...fields,
            role,
            id: crypto.randomUUID(),
            attachmentName: attachment?.name,
          },
        ],
      }));
      setFeedback("Réclamation enregistrée dans la maquette.");
    }
    if (kind === "review") {
      update((data) => ({
        ...data,
        reviews: [
          ...data.reviews,
          { ...values, role, id: crypto.randomUUID() },
        ],
      }));
      setFeedback("Avis enregistré dans la maquette.");
    }
    if (kind === "settings") {
      update((data) => ({
        ...data,
        profiles: {
          ...data.profiles,
          [role]: { ...values, alerts: values.alerts === "on" },
        },
      }));
      setFeedback("Préférences enregistrées dans ce navigateur.");
    }
    if (kind !== "settings") form.reset();
  }

  return (
    <Page title={titles[kind]} description={descriptions[kind]}>
      <Feedback>{feedback}</Feedback>
      {kind === "review" &&
        snapshot.reviews.filter((item) => item.role === role).length > 0 && (
          <Panel title="Avis enregistrés">
            <ul className="ws-recap">
              {snapshot.reviews
                .filter((item) => item.role === role)
                .map((item) => (
                  <li key={item.id}>
                    Réservation #{item.rental} · {item.rating}/5 ·{" "}
                    {item.comment}
                  </li>
                ))}
            </ul>
          </Panel>
        )}
      {kind === "claim" &&
        snapshot.claims.filter((item) => item.role === role).length > 0 && (
          <Panel title="Mes réclamations">
            <ul className="ws-recap">
              {snapshot.claims
                .filter((item) => item.role === role)
                .map((item) => (
                  <li key={item.id}>
                    {item.subject} · Réservation #{item.rental} · En attente{" "}
                    {item.attachmentName && `· ${item.attachmentName}`}
                  </li>
                ))}
            </ul>
          </Panel>
        )}
      <Panel
        title={
          kind === "settings"
            ? "Profil et alertes"
            : kind === "review"
              ? "Donner un avis"
              : "Nouvelle réclamation"
        }
      >
        {hasChoices ? (
          <form id={formId} className="ws-form" onSubmit={submit}>
            {(kind === "review" || kind === "claim") && (
              <label>
                Réservation
                <select
                  name="rental"
                  defaultValue={
                    availableRentals.some(
                      (item) => item.id === requested.get("rental"),
                    )
                      ? requested.get("rental")
                      : availableRentals[0]?.id
                  }
                >
                  {availableRentals.map((item) => (
                    <option value={item.id} key={item.id}>
                      #{item.id} ·{" "}
                      {
                        snapshot.listings.find(
                          (listing) => listing.id === item.listing,
                        )?.name
                      }
                    </option>
                  ))}
                </select>
              </label>
            )}
            {kind === "review" && (
              <>
                <div className="ws-grid">
                  <label>
                    Sympathie
                    <select name="rating">
                      {[5, 4, 3, 2, 1].map((number) => (
                        <option key={number}>{number}</option>
                      ))}
                    </select>
                  </label>
                  {!roleIsPartner(role) && (
                    <label>
                      État de l’outil
                      <select name="toolRating">
                        {[5, 4, 3, 2, 1].map((number) => (
                          <option key={number}>{number}</option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <label>
                  Commentaire
                  <textarea name="comment" rows={4} required />
                </label>
              </>
            )}
            {kind === "claim" && (
              <>
                <label>
                  Sujet
                  <input name="subject" maxLength={120} required />
                </label>
                <label>
                  Motif
                  <select name="reason">
                    <option>Caution contestée</option>
                    <option>Objet endommagé</option>
                    <option>Objet non rendu</option>
                    <option>Autre</option>
                  </select>
                </label>
                <label>
                  Description
                  <textarea name="description" rows={4} required />
                </label>
                <label>
                  Justificatif facultatif
                  <input
                    name="attachment"
                    type="file"
                    accept="image/jpeg,image/png,application/pdf"
                  />
                </label>
              </>
            )}
            {kind === "settings" && (
              <>
                <div className="ws-grid">
                  <label>
                    Surnom
                    <input
                      name="name"
                      defaultValue={settings.name ?? ""}
                      placeholder={
                        roleIsPartner(role) ? "Atelier du Nord" : "Salma"
                      }
                      required
                    />
                  </label>
                  <label>
                    Ville
                    <input
                      name="city"
                      defaultValue={settings.city ?? "Tétouan"}
                      required
                    />
                  </label>
                  <label>
                    Catégorie suivie
                    <select
                      name="category"
                      defaultValue={settings.category ?? "Toutes"}
                    >
                      <option>Toutes</option>
                      <option>Bricolage</option>
                      <option>Réparation</option>
                      <option>Jardinage</option>
                    </select>
                  </label>
                </div>
                <label className="ws-check">
                  <input
                    type="checkbox"
                    name="alerts"
                    defaultChecked={settings.alerts}
                  />{" "}
                  Recevoir les alertes du catalogue
                </label>
              </>
            )}
            <div className="ws-actions">
              <WorkspaceButton primary type="submit">
                {kind === "settings" ? <Settings size={16} /> : null}
                {kind === "settings"
                  ? "Enregistrer les paramètres"
                  : kind === "review"
                    ? "Envoyer mon avis"
                    : "Envoyer la demande"}
              </WorkspaceButton>
            </div>
          </form>
        ) : (
          <Empty>
            {kind === "review"
              ? "Aucune location terminée à évaluer."
              : "Aucun élément éligible pour le moment."}
          </Empty>
        )}
      </Panel>
    </Page>
  );
}

export function ReviewsPage() {
  return <FormPage kind="review" />;
}
export function ClaimsPage() {
  return <FormPage kind="claim" />;
}
export function PaymentPage() {
  const [params] = useSearchParams();
  const { dashboard } = useWorkspace();
  const id = params.get("reservation");

  if (id && /^[1-9][0-9]*$/.test(id)) {
    const token = getSessionToken();
    return <PaiementLocation key={id + ":" + token} id={id} token={token} />;
  }

  const reservations = (dashboard?.data?.reservations ?? []).filter(reservation =>
    ["confirmee", "en_cours", "terminee"].includes(reservation.statut));
  return (
    <section className="pv-page pv-page--client" aria-labelledby="pv-client-title">
      <BannierePaiements id="pv-client-title" espace="Espace client" destination="/dashboard/overview"
        titre="Mes paiements" description="Consultez les paiements et les reçus de vos réservations." />
      {reservations.length > 0 ? <TableauPaiementsClient reservations={reservations} /> : (
        <Panel>
          {dashboard?.loading ? <Empty>Chargement des réservations…</Empty>
            : dashboard?.error ? <p role="alert">{dashboard.error.message}</p>
            : <Empty>Vos réservations confirmées apparaîtront ici.</Empty>}
        </Panel>
      )}
    </section>
  );
}

function TableauPaiementsClient({ reservations }) {
  return (
    <section className="client-payments" aria-labelledby="client-payments-title">
      <header className="client-payments__header">
        <span className="client-payments__heading-icon"><CreditCard size={22} aria-hidden="true" /></span>
        <div>
          <h2 id="client-payments-title">Paiements des réservations</h2>
          <p>{reservations.length} réservation{reservations.length > 1 ? "s" : ""}</p>
        </div>
      </header>
      <table className="client-payments__table" aria-labelledby="client-payments-title" role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col">Équipement</th>
            <th scope="col">Période de location</th>
            <th scope="col">Montant</th>
            <th scope="col">Paiement</th>
            <th scope="col"><span className="client-payments__sr-only">Action</span></th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {reservations.map(reservation => {
            const reference = "RES-" + reservation.id;
            const total = Math.round(Number(reservation.prix_total ?? 0) * 100)
              + Math.round(Number(reservation.frais_livraison ?? 0) * 100)
              + Math.round(Number(reservation.caution_montant ?? 0) * 100);
            const montantRegle = reservation.montant_regle == null
              ? null
              : Math.round(Number(reservation.montant_regle) * 100);
            const reglee = total > 0 && montantRegle !== null && montantRegle >= total;
            const peutPayer = reservation.statut === "confirmee" && montantRegle !== null && montantRegle < total;
            const dateDebut = dateDemande(reservation.date_debut);
            const dateFin = dateDemande(reservation.date_fin);
            const partenaire = reservation.partenaire_surnom
              || [reservation.partenaire_prenom, reservation.partenaire_nom].filter(Boolean).join(" ");
            const lien = "/dashboard/payments?reservation=" + encodeURIComponent(reservation.id);

            return (
              <tr key={reservation.id} role="row">
                <th scope="row" className="client-payments__equipment" role="rowheader">
                  <div className="client-payments__item">
                    <PhotoPaiement key={reservation.objet_photo} photo={reservation.objet_photo} />
                    <div>
                      <strong>{reservation.objet_nom || "Équipement réservé"}</strong>
                      <small>{reference}{partenaire ? " · " + partenaire : ""}</small>
                    </div>
                  </div>
                </th>
                <td className="client-payments__period" role="cell">
                  <span aria-hidden="true" className="client-payments__label">Période</span>
                  <span>{dateDebut}{dateDebut !== dateFin ? " – " + dateFin : ""}</span>
                </td>
                <td className="client-payments__amount" role="cell">
                  <span aria-hidden="true" className="client-payments__label">Montant</span>
                  <strong>{money.format(total / 100)}</strong>
                  {Number(reservation.frais_livraison) > 0 && (
                    <small>dont {money.format(Number(reservation.frais_livraison))} de livraison</small>
                  )}
                </td>
                <td className="client-payments__status" role="cell">
                  <span aria-hidden="true" className="client-payments__label">Paiement</span>
                  <span className="client-payments__badge" data-tone={reglee ? "paid" : peutPayer ? "due" : "neutral"}>
                    {reglee ? <CheckCircle2 size={15} aria-hidden="true" /> : <span className="client-payments__status-dot" aria-hidden="true" />}
                    {reglee ? "Payé" : peutPayer ? "À régler" : statutLibelles[reservation.statut]}
                  </span>
                </td>
                <td className="client-payments__action" role="cell">
                  <Link className={peutPayer ? "ws-btn ws-btn--primary" : "ws-btn"} to={lien}
                    aria-label={(reglee ? "Voir le reçu" : "Voir le paiement") + " " + reference}>
                    {reglee ? "Voir le reçu" : "Voir le paiement"}
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function PhotoPaiement({ photo }) {
  const [indisponible, setIndisponible] = useState(false);
  return (
    <span className="client-payments__photo">
      {photo && !indisponible
        ? <img src={resoudreMediaPublic(photo)} alt="" loading="lazy" decoding="async"
          onError={() => setIndisponible(true)} />
        : <Package size={26} strokeWidth={1.5} aria-hidden="true" />}
    </span>
  );
}

function PaiementLocation({ id, token }) {
  const [reservation, setReservation] = useState(null);
  const [erreur, setErreur] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [reseau, setReseau] = useState("visa");
  const [numero, setNumero] = useState("");
  const [expiration, setExpiration] = useState("");
  const [cvc, setCvc] = useState("");
  const [tentative, setTentative] = useState(0);
  const requeteEnCours = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    chargerPaiementReservation(id, token, { signal: controller.signal })
      .then(setReservation)
      .catch(error => {
        if (!controller.signal.aborted) setErreur(error.message);
      });
    return () => controller.abort();
  }, [id, token, tentative]);

  async function payer(event) {
    event.preventDefault();
    if (requeteEnCours.current || !reservation?.peut_payer) return;
    if (numero.replace(/\s/g, "") !== "1234123412341234"
      || !/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiration.trim())
      || !/^\d{3}$/.test(cvc)) {
      setErreur("Saisissez la carte de démonstration, une date MM/AA et un CVC de trois chiffres.");
      return;
    }

    requeteEnCours.current = true;
    setEnvoi(true);
    setErreur("");
    try {
      const stockage = "kritool.paiement.reservation." + id;
      const cle = sessionStorage.getItem(stockage) ?? crypto.randomUUID();
      sessionStorage.setItem(stockage, cle);
      const resultat = await chargerPaiementReservation(id, token, { cle });
      setReservation(resultat);
      setNumero("");
      setExpiration("");
      setCvc("");
    } catch (error) {
      setErreur(error.message);
    } finally {
      requeteEnCours.current = false;
      setEnvoi(false);
    }
  }

  if (!reservation) {
    return (
      <Page title="Paiement">
        {erreur ? (
          <div role="alert">
            <p>{erreur}</p>
            <button className="ws-btn" type="button" onClick={() => {
              setErreur("");
              setTentative(value => value + 1);
            }}>Réessayer</button>
          </div>
        ) : <Empty>Chargement des informations de paiement…</Empty>}
      </Page>
    );
  }

  const reglee = reservation.paiement && reservation.reste_a_payer === 0;
  return (
    <Page title="Paiement de votre location">
      <div className="ws-checkout">
        <div className="ws-checkout__form">
          {reglee ? (
            <div className="ws-payment-success" role="status">
              <CheckCircle2 size={22} />
              <div>
                <strong>Déjà payée</strong>
                <p>{money.format(reservation.paiement.montant)} · {reservation.paiement.reference_transaction}</p>
                <p>{dateDemande(reservation.paiement.date_paiement)}</p>
              </div>
            </div>
          ) : reservation.paiement_partiel ? (
            <Empty>Un paiement partiel est déjà enregistré. Le paiement par carte doit couvrir le montant total en une seule fois. Contactez le support pour régulariser cette réservation.</Empty>
          ) : reservation.peut_payer ? (
            <form className="ws-checkout__section" onSubmit={payer} autoComplete="off">
              <div className="ws-checkout__heading">
                <span className="ws-checkout__heading-icon"><CreditCard size={24} /></span>
                <div><h2>Paiement par carte</h2><p>Simulation KriTool. Utilisez la carte 1234 1234 1234 1234.</p></div>
              </div>
              <fieldset>
                <legend>Mode de paiement</legend>
                <div className="ws-checkout__methods">
                  {[["visa", "Visa", visaLogo], ["mastercard", "Mastercard", mastercardLogo]].map(([id, nom, logo]) => (
                    <label key={id} aria-label={nom}
                      className={`ws-checkout__method${reseau === id ? " ws-checkout__method--selected" : ""}`}>
                      <input type="radio" name="reseau" value={id} checked={reseau === id}
                        onChange={() => setReseau(id)} />
                      <span aria-hidden="true" className={`ws-checkout__method-logo ws-checkout__method-logo--${id}`}>
                        <img src={logo} alt="" />
                      </span>
                      <span>{nom}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="ws-checkout__card">
                <label>Numéro de carte
                  <input value={numero} onChange={e => setNumero(e.target.value)} inputMode="numeric" placeholder="1234 1234 1234 1234" required />
                </label>
                <label>Date d’expiration
                  <input value={expiration} onChange={e => setExpiration(e.target.value)} placeholder="MM/AA" required />
                </label>
                <label>CVC
                  <input value={cvc} onChange={e => setCvc(e.target.value)} inputMode="numeric" maxLength={3} placeholder="007" required />
                </label>
              </div>
              {erreur && <p role="alert" className="ws-error">{erreur}</p>}
              <button className="ws-btn ws-btn--primary ws-checkout__submit" type="submit" disabled={envoi}>
                {envoi ? "Paiement en cours…" : "Payer " + money.format(reservation.total_a_payer)}
              </button>
            </form>
          ) : <Empty>{paymentAccessMessage(reservation.statut)}</Empty>}
        </div>
        <aside className="ws-checkout__summary">
          <div className="ws-checkout__product">
            <div className="ws-checkout__product-image">
              {reservation.photo ? <img src={resoudreMediaPublic(reservation.photo)} alt="" /> : <Package size={30} />}
            </div>
            <div><strong>{reservation.equipement}</strong><small>{reservation.reference} · {reservation.partenaire}</small></div>
          </div>
          <div className="ws-checkout__line"><span>Statut</span><strong>{statutLibelles[reservation.statut] ?? reservation.statut}</strong></div>
          <div className="ws-checkout__line"><span>Dates</span><strong>{dateDemande(reservation.date_debut)} – {dateDemande(reservation.date_fin)}</strong></div>
          <div className="ws-checkout__line"><span>Location</span><strong>{money.format(reservation.prix_location)}</strong></div>
          <div className="ws-checkout__line"><span>Livraison</span><strong>{money.format(reservation.frais_livraison)}</strong></div>
          <div className="ws-checkout__total"><span>Total à payer</span><strong>{money.format(reservation.total_a_payer)}</strong></div>
          <div className="ws-checkout__line"><span>Caution</span><strong>{money.format(reservation.caution)}</strong></div>
          {reservation.mode_paiement && (
            <div className="ws-checkout__line">
              <span>Préférence déclarée</span>
              <strong>{reservation.mode_paiement === "main" ? "En main propre" : "En ligne"}</strong>
            </div>
          )}
        </aside>
      </div>
    </Page>
  );
}

export function PremiumPage() {
  return <FormPage kind="premium" />;
}
export function SettingsPage() {
  const { role } = useWorkspace();
  return roleIsPartner(role) ? (
    <FormPage kind="settings" />
  ) : (
    <ClientAccountProfilePage />
  );
}

function ClientAccountProfilePage() {
  const [profil, setProfil] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [sessionVerifiee, setSessionVerifiee] = useState();
  const [verificationChargement, setVerificationChargement] = useState(true);

  useEffect(() => {
    if (workspacePreview) {
      setSessionVerifiee(false);
      setLoading(false);
      setVerificationChargement(false);
      return;
    }

    const token = getSessionToken();
    if (!token) {
      setSessionVerifiee(false);
      setFeedback("Connectez-vous pour consulter votre profil client.");
      setLoading(false);
      setVerificationChargement(false);
      return;
    }

    let ignore = false;
    async function chargerProfilSiVerifie() {
      try {
        const verifiee = await getClientProfileVerification(token);
        if (ignore) return;
        if (!verifiee) {
          setSessionVerifiee(false);
          return;
        }

        const autorisation = await authorizeClientProfile(token);
        const value = await fetchClientProfile(
          token,
          autorisation.profil_token,
        );
        if (!ignore) {
          setProfil(value);
          setSessionVerifiee(true);
        }
      } catch (cause) {
        if (ignore) return;
        setFeedback(
          cause instanceof Error
            ? cause.message
            : "Profil client indisponible.",
        );
        setSessionVerifiee(false);
      } finally {
        if (!ignore) {
          setLoading(false);
          setVerificationChargement(false);
        }
      }
    }

    void chargerProfilSiVerifie();

    return () => {
      ignore = true;
    };
  }, []);

  const evaluation = profil?.evaluation;
  const noteMoyenne = evaluation?.note_moyenne;
  const avis = Array.isArray(evaluation?.avis) ? evaluation.avis : [];
  const noteAffichee = noteMoyenne != null
    ? Number(noteMoyenne)
    : null;
  const noteEtoiles = noteAffichee != null ? Math.max(
    0,
    Math.min(5, Math.floor(noteAffichee)),
  ) : 0;
  const prenom = profil?.prenom ?? "";
  const nom = profil?.nom ?? "";
  const name = [prenom, nom].filter(Boolean).join(" ") || clientProfileMock.name;
  const initials = (prenom || nom)
    ? `${prenom?.[0] ?? ""}${nom?.[0] ?? ""}`.toUpperCase()
    : clientProfileMock.initials;

  if (sessionVerifiee !== true) {
    const connecte = workspacePreview || Boolean(getSessionToken());

    return (
      <Page
        title="Profil client"
        description="Vérifiez votre compte pour consulter vos informations personnelles."
      >
        <Feedback>{feedback}</Feedback>
        {verificationChargement ? (
          <p className="ws-muted" role="status">Vérification de la session…</p>
        ) : connecte ? (
          <Panel title="Vérification du compte">
            <CodeEmailCard envoyer={envoyerCodeProfil} verifier={verifierCodeProfil}
              intro={workspacePreview ? "Code de démonstration : 123456." : undefined} />
          </Panel>
        ) : (
          <p className="ws-muted">Connectez-vous pour consulter votre profil client.</p>
        )}
      </Page>
    );
  }

  async function enregistrerProfil(event) {
    event.preventDefault();
    if (workspacePreview) {
      const values = Object.fromEntries(new FormData(event.currentTarget));
      setProfil((current) => ({ ...current, ...values }));
      setEditing(false);
      setFeedback("Profil client enregistré.");
      return;
    }

    const token = getSessionToken();
    if (!token) {
      setFeedback("Vous devez être connecté pour modifier votre profil.");
      return;
    }

    const values = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setFeedback("");
    try {
      const autorisation = await authorizeClientProfile(token);
      const updated = await updateClientProfile(
        token,
        values,
        autorisation.profil_token,
      );
      setProfil(updated);
      setEditing(false);
      setFeedback("Profil client enregistré.");
    } catch (cause) {
      if (
        cause?.code === "VERIFICATION_NECESSAIRE" ||
        cause?.code === "PROFIL_ACCES_EXPIRE"
      ) {
        setSessionVerifiee(false);
        setProfil(null);
      }
      setFeedback(
        cause instanceof Error
          ? cause.message
          : "La modification du profil a échoué.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function envoyerCodeProfil() {
    if (workspacePreview) return { expires_in: 120 };
    const token = getSessionToken();
    if (!token) throw new Error("Connectez-vous pour consulter votre profil client.");
    return sendClientProfileCode(token);
  }

  async function verifierCodeProfil(code) {
    if (workspacePreview) {
      if (code !== "123456") {
        throw new Error("Le code de démonstration est 123456.");
      }
      const [prenom, ...nom] = clientProfileMock.name.split(" ");
      setProfil({
        id: "demo",
        prenom,
        nom: nom.join(" "),
        surnom: "Salma",
        ville: clientProfileMock.city,
        email: clientProfileMock.email,
        telephone: clientProfileMock.phone,
        adresse: "",
        evaluation: {
          note_moyenne: clientProfileMock.note,
          nombre_avis: 0,
          avis: [],
        },
      });
      setSessionVerifiee(true);
      return;
    }

    const token = getSessionToken();
    if (!token) throw new Error("Connectez-vous pour consulter votre profil client.");

    const verification = await verifyClientProfileCode(token, code);
    if (typeof verification?.profil_token !== "string" || !verification.profil_token.trim()) {
      throw new Error("La vérification de session est indisponible.");
    }

    const value = await fetchClientProfile(token, verification.profil_token);
    setProfil(value);
    setSessionVerifiee(true);
  }

  return (
    <Page
      title="Profil client"
      description="Informations personnelles, note globale et avis publiés."
    >
      <Feedback>{feedback}</Feedback>
      <div className="ws-client-profile-layout">
        <section className="ws-client-profile">
          <div className="ws-client-profile__identity">
            <div className="ws-client-profile__avatar">
              {loading ? "…" : initials}
            </div>
            <div>
              <h2>{loading ? "Chargement…" : name}</h2>
              <p>
                <ShieldCheck size={16} aria-hidden="true" /> Compte vérifié
              </p>
            </div>
            <div
              className="ws-client-profile__rating"
              aria-label={
                noteAffichee != null
                  ? `Note ${noteAffichee.toFixed(1)} sur 5`
                  : "Aucune note"
              }
            >
              <div>
                {Array.from({ length: 5 }, (_, index) => (
                  <Star
                    key={index}
                    size={18}
                    fill={index < noteEtoiles ? "currentColor" : "none"}
                  />
                ))}
              </div>
              <strong>
                {noteAffichee != null
                  ? `${noteAffichee.toFixed(1)} / 5`
                  : "Aucune note"}
              </strong>
            </div>
          </div>

          <p className="ws-client-profile__avis"><Star size={16} fill="currentColor" aria-hidden="true" /> Avis : {evaluation?.nombre_avis ?? avis.length}</p>
        </section>

        <Panel
          title="Informations personnelles"
          action={
            !editing ? (
              <WorkspaceButton
                primary
                type="button"
                onClick={() => setEditing(true)}
              >
                Modifier
              </WorkspaceButton>
            ) : null
          }
        >
          {editing ? (
            <form className="ws-form" onSubmit={enregistrerProfil}>
            <div className="ws-grid">
              <label>
                Prénom
                <input
                  name="prenom"
                  defaultValue={prenom}
                  key={`prenom-${profil?.id ?? "loading"}`}
                  required
                />
              </label>
              <label>
                Nom
                <input
                  name="nom"
                  defaultValue={nom}
                  key={`nom-${profil?.id ?? "loading"}`}
                  required
                />
              </label>
              <label>
                Surnom
                <input
                  name="surnom"
                  defaultValue={profil?.surnom ?? ""}
                  key={`surnom-${profil?.id ?? "loading"}`}
                  required
                />
              </label>
              <label>
                Ville
                <input
                  name="ville"
                  defaultValue={profil?.ville ?? ""}
                  key={`ville-${profil?.id ?? "loading"}`}
                />
              </label>
              <label>
                E-mail
                <input
                  name="email"
                  type="email"
                  defaultValue={profil?.email ?? ""}
                  key={`email-${profil?.id ?? "loading"}`}
                  required
                />
              </label>
              <label>
                Téléphone
                <input
                  name="telephone"
                  defaultValue={profil?.telephone ?? ""}
                  key={`telephone-${profil?.id ?? "loading"}`}
                />
              </label>
            </div>
            <label>
              Adresse
              <input
                name="adresse"
                defaultValue={profil?.adresse ?? ""}
                key={`adresse-${profil?.id ?? "loading"}`}
              />
            </label>
            <div className="ws-actions">
              <WorkspaceButton primary type="submit" disabled={saving}>
                {saving ? "Enregistrement…" : "Enregistrer"}
              </WorkspaceButton>
              <WorkspaceButton
                type="button"
                disabled={saving}
                onClick={() => setEditing(false)}
              >
                Annuler
              </WorkspaceButton>
            </div>
            </form>
          ) : (
            <dl className="ws-client-profile__facts">
              <div>
                <dt>Prénom</dt>
                <dd>{prenom || "Non renseigné"}</dd>
              </div>
              <div>
                <dt>Nom</dt>
                <dd>{nom || "Non renseigné"}</dd>
              </div>
              <div>
                <dt>Surnom</dt>
                <dd>{profil?.surnom || "Non renseigné"}</dd>
              </div>
              <div>
                <dt>Ville</dt>
                <dd>{profil?.ville || "Non renseignée"}</dd>
              </div>
              <div>
                <dt>E-mail</dt>
                <dd>{profil?.email || "Non renseigné"}</dd>
              </div>
              <div>
                <dt>Téléphone</dt>
                <dd>{profil?.telephone || "Non renseigné"}</dd>
              </div>
              <div>
                <dt>Adresse</dt>
                <dd>{profil?.adresse || "Non renseignée"}</dd>
              </div>
            </dl>
          )}
        </Panel>

        <Panel title={`Mes avis (${evaluation?.nombre_avis ?? avis.length})`}>
          {avis.length ? (
            <div className="ws-client-reviews">
            {avis.map((review) => {
              const reviewStars = Math.max(
                0,
                Math.min(5, Math.floor(review.note)),
              );
              return (
                <article
                  key={review.id}
                  className="ws-client-review"
                >
                  <div>
                    <strong>{review.partenaire}</strong>
                    {review.date_publication && (
                      <span>
                        {new Date(review.date_publication).toLocaleDateString("fr-MA")}
                      </span>
                    )}
                    {review.commentaire && <p>{review.commentaire}</p>}
                  </div>
                  <div
                    className="ws-client-review__rating"
                    aria-label={`Note ${review.note} sur 5`}
                  >
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star
                        key={index}
                        size={16}
                        fill={index < reviewStars ? "currentColor" : "none"}
                      />
                    ))}
                  </div>
                </article>
              );
            })}
            </div>
          ) : (
            <p className="ws-empty">Aucun avis publié par les partenaires.</p>
          )}
        </Panel>
      </div>
    </Page>
  );
}
export function WorkspaceNotFound() {
  const { base } = useWorkspace();
  return (
    <Page
      title="Page introuvable"
      actions={
        <WorkspaceButton to={`${base}/overview`}>
          Retour à la vue d’ensemble
        </WorkspaceButton>
      }
    />
  );
}
