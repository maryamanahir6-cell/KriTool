import { useEffect, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, CalendarDays, ClipboardList,
  Heart, Package, Plus, Search, Settings, ShieldCheck, Sparkles, Star,
} from "lucide-react";

import { chargerAnnoncesPartenaire } from "../annonces/annonces.api";
import { workspacePreview } from "./demoConfig";
import StateCard from "../../components/dashboard/StateCard";
import WelcomeBanner from "../../components/dashboard/WelcomeBanner";
import drill from "../../assets/drill.webp";
import saw from "../../assets/circular-saw.webp";
import sander from "../../assets/orbital-sander.webp";

const pictures = { drill, saw, sander };
const money = new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD" });
const roleIsPartner = (role) => role === "partner";
const rentalUrl = (base, role, id) => `${base}/${roleIsPartner(role) ? "demandes" : "reservations"}/${id}`;
const sampleTitle = { reservations: "Mes réservations", requests: "Demandes reçues", active: "Locations en cours", history: "Historique" };
const statuses = {
  "En attente": "pending", "Confirmée": "positive", "En cours": "active",
  "Terminée": "positive", "Refusée": "negative", "Annulée": "negative",
};

export function WorkspaceButton({ to, onClick, children, primary = false, type = "button" }) {
  const className = `ws-btn${primary ? " ws-btn--primary" : ""}`;
  if (to) return <Link className={className} to={to}>{children}</Link>;
  return <button className={className} type={type} onClick={onClick}>{children}</button>;
}

function Page({ title, description, actions, children }) {
  return (
    <div className="ws-page">
      <header className="ws-heading">
        <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
        {actions && <div className="ws-actions">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

function Panel({ title, action, children }) {
  return (
    <section className="ws-panel">
      {(title || action) && <header className="ws-panel-heading">{title && <h2>{title}</h2>}{action}</header>}
      {children}
    </section>
  );
}

function Empty({ children }) {
  return <div className="ws-empty"><Package size={23} aria-hidden="true" /><p>{children}</p></div>;
}

function Feedback({ children }) {
  return children ? <p className="ws-feedback" role="status">{children}</p> : null;
}

function DemoNote() {
  return <p className="ws-demo-note">Données de démonstration. Les actions de cette page restent dans ce navigateur.</p>;
}

function Status({ children }) {
  return <span className={`ws-status ws-status--${statuses[children] ?? "neutral"}`}>{children}</span>;
}

function useWorkspace() {
  const context = useOutletContext();
  const { snapshot, update } = context.demo;
  return { ...context, snapshot, update, matches: (text) =>
    text.toLocaleLowerCase().includes(context.searchQuery.trim().toLocaleLowerCase()) };
}

function RentalList({ rentals, workspace }) {
  const { snapshot, base, role, matches } = workspace;
  const rows = rentals.map((rental) => ({
    ...rental, equipment: snapshot.listings.find((item) => item.id === rental.listing),
  })).filter((row) => matches(`${row.equipment?.name ?? ""} ${row.renter} ${row.owner} ${row.status}`));

  if (!rows.length) return <Empty>Aucune location à afficher.</Empty>;
  return (
    <div className="ws-table">
      <table>
        <thead><tr><th>Équipement</th><th>{roleIsPartner(role) ? "Client" : "Partenaire"}</th><th>Période</th><th>Statut</th><th>Dossier</th></tr></thead>
        <tbody>{rows.map((row) => (
          <tr key={row.id}>
            <td><strong>{row.equipment?.name ?? "Équipement"}</strong><small>Réservation #{row.id}</small></td>
            <td>{roleIsPartner(role) ? row.renter : row.owner}</td>
            <td>{row.period}</td>
            <td><Status>{row.status}</Status></td>
            <td><Link className="ws-inline" to={rentalUrl(base, role, row.id)}>Consulter <ArrowUpRight size={15} aria-hidden="true" /></Link></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

export function PartnerOverview() {
  const workspace = useWorkspace();
  const { snapshot, base, userName } = workspace;
  const navigate = useNavigate();
  const [catalogue, setCatalogue] = useState({ data: [], loading: !workspacePreview, error: "" });

  useEffect(() => {
    if (workspacePreview) return;
    const controller = new AbortController();
    chargerAnnoncesPartenaire(controller.signal).then(data => {
      if (!controller.signal.aborted) setCatalogue({ data, loading: false, error: "" });
    }).catch(error => {
      if (!controller.signal.aborted) setCatalogue({ data: [], loading: false, error: error.message });
    });
    return () => controller.abort();
  }, []);

  const listings = workspacePreview
    ? snapshot.listings.filter(item => !item.archived).map(item => ({
        annonce_id: item.id, nom: item.name, ville: item.city,
        prix_par_jour: item.price, photo_url: pictures[item.image],
      }))
    : catalogue.data.filter(item => item.statut === "active");
  const count = status => workspacePreview ? snapshot.rentals.filter(rental => rental.status === status).length : "—";
  const stats = [
    ["Annonces actives", catalogue.loading || catalogue.error ? "—" : listings.length, Package, "green"],
    ["Demandes en attente", count("En attente"), ClipboardList, "orange"],
    ["Locations en cours", count("En cours"), CalendarDays, "blue"],
    ["Locations terminées", count("Terminée"), ShieldCheck, "slate"],
  ];

  return (
    <div className="overview-page atelier-overview">
      <WelcomeBanner heading={`Bonjour, ${userName}`} actionLabel="Ajouter un équipement"
        description="Retrouvez vos annonces et suivez vos demandes de location."
        onNewReservation={() => navigate(`${base}/ajouter-annonce`)} />
      <div className="stats-grid atelier-stats">{stats.map(([title, value, icon, variant]) =>
        <StateCard key={title} {...{ title, value, icon, variant }} />)}</div>
      <div className="atelier-summary-grid">
        <Panel title="Demandes récentes" action={<Link className="ws-inline" to={`${base}/demandes`}>Voir les demandes <ArrowRight size={16} /></Link>}>
          {workspacePreview
            ? <RentalList rentals={snapshot.rentals.slice(0, 2)} workspace={workspace} />
            : <Empty>Les données de demandes et de locations ne sont pas encore reliées à ce tableau de bord.</Empty>}
        </Panel>
        <Panel title="Annonces actives" action={<Link className="ws-inline" to={`${base}/annonces`}>Voir toutes <ArrowRight size={16} /></Link>}>
          {catalogue.loading ? <p role="status">Chargement des annonces…</p>
            : catalogue.error ? <p role="alert">{catalogue.error}</p>
            : listings.length === 0 ? <Empty>Aucune annonce active.</Empty>
            : <ul className="atelier-listing-summary">{listings.slice(0, 4).map(item => (
                <li key={item.annonce_id}>
                  <span className="atelier-thumb">{item.photo_url ? <img src={item.photo_url} alt="" loading="lazy" /> : <Package size={24} aria-hidden="true" />}</span>
                  <div><strong>{item.nom}</strong><small>{item.ville} · {money.format(item.prix_par_jour)} / jour</small></div>
                </li>
              ))}</ul>}
        </Panel>
      </div>
      {workspacePreview && <DemoNote />}
    </div>
  );
}

export function RentalsPage({ section }) {
  const workspace = useWorkspace();
  const { snapshot, role } = workspace;
  const [filter, setFilter] = useState("Toutes");
  const options = section === "active" ? ["En cours", "Confirmée"]
    : section === "history" ? ["Terminée", "Refusée", "Annulée"]
    : ["Toutes", "En attente", "Confirmée", "En cours", "Terminée", "Refusée", "Annulée"];
  const rows = snapshot.rentals.filter((item) => options.includes(item.status)
    && (filter === "Toutes" || item.status === filter));

  return (
    <Page title={sampleTitle[section]} description={roleIsPartner(role) ? "Consultez les demandes et suivez les remises et les retours de matériel." : "Retrouvez les dates, le statut et les actions de chaque location."}
      actions={!roleIsPartner(role) && <WorkspaceButton to="/" primary><Search size={17} /> Rechercher un outil</WorkspaceButton>}>
      <DemoNote />
      <Panel title="Locations" action={<label className="ws-filter">Statut
        <select value={filter} onChange={(event) => setFilter(event.target.value)}>
          {[...new Set(["Toutes", ...options])].map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>}>
        <RentalList rentals={rows} workspace={workspace} />
      </Panel>
    </Page>
  );
}

function updateRental(update, id, patch) {
  update((data) => ({ ...data, rentals: data.rentals.map((entry) => entry.id === id ? { ...entry, ...patch } : entry) }));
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

  if (!item) return <Page title="Réservation introuvable" actions={<WorkspaceButton to={back}>Retour aux locations</WorkspaceButton>} />;
  const canCancel = ["En attente", "Confirmée"].includes(item.status);
  const showContacts = ["Confirmée", "En cours", "Terminée"].includes(item.status);

  function change(patch, text) {
    updateRental(update, item.id, patch);
    setDecision(null);
    setFeedback(text);
  }

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (decision === "return") {
      change({ status: "Terminée", condition: form.get("condition"), deposit: form.get("deposit") }, "Retour enregistré.");
    } else {
      change({ status: decision === "refuse" ? "Refusée" : "Annulée", reason: form.get("reason").trim() }, "Le dossier a été mis à jour.");
    }
  }

  return (
    <Page title={equipment?.name ?? "Dossier de réservation"} description={`Réservation #${item.id} · ${item.period}`}
      actions={<WorkspaceButton to={back}>Retour aux locations</WorkspaceButton>}>
      <DemoNote /><Feedback>{feedback}</Feedback>
      <div className="ws-grid">
        <Panel title="Suivi de la location" action={<Status>{item.status}</Status>}>
          <dl className="ws-facts"><div><dt>Période</dt><dd>{item.period}</dd></div><div><dt>Caution</dt><dd>{money.format(equipment?.caution ?? 0)} · {item.deposit}</dd></div>
          <div><dt>Mode de remise</dt><dd>Retrait chez le partenaire</dd></div><div><dt>Mode de retour</dt><dd>Retour au point de retrait</dd></div>
          {item.condition && <div><dt>État au retour</dt><dd>{item.condition}</dd></div>}
          {item.reason && <div><dt>Motif</dt><dd>{item.reason}</dd></div>}</dl>
        </Panel>
        <Panel title={partner ? "Client" : "Partenaire"}>
          <p>{partner ? item.renter : item.owner}</p>
          {showContacts ? <p className="ws-muted">Coordonnées de démonstration · contact@example.test</p> :
            <p className="ws-muted">Les coordonnées deviennent visibles après confirmation.</p>}
          {partner && <WorkspaceButton to={`${back}/${item.id}/client`}>Voir la fiche client</WorkspaceButton>}
        </Panel>
      </div>
      <Panel title="Actions">
        <div className="ws-actions">
          {partner && item.status === "En attente" && <>
            <WorkspaceButton primary onClick={() => change({ status: "Confirmée" }, "Demande acceptée.")}>Accepter la demande</WorkspaceButton>
            <WorkspaceButton onClick={() => setDecision("refuse")}>Refuser</WorkspaceButton>
          </>}
          {partner && item.status === "Confirmée" && <WorkspaceButton primary onClick={() => change({ status: "En cours", deposit: "Remise" }, "Remise et caution enregistrées.")}>Confirmer la remise</WorkspaceButton>}
          {partner && item.status === "En cours" && <WorkspaceButton primary onClick={() => setDecision("return")}>Enregistrer le retour</WorkspaceButton>}
          {canCancel && <WorkspaceButton onClick={() => setDecision("cancel")}>Annuler la réservation</WorkspaceButton>}
          {item.status === "Terminée" && <WorkspaceButton primary to={`${base}/reviews?rental=${item.id}`}><Star size={16} /> Donner un avis</WorkspaceButton>}
          <WorkspaceButton to={`${base}/messages?rental=${item.id}`}>Envoyer un message</WorkspaceButton>
          <WorkspaceButton to={`${base}/claims?rental=${item.id}`}>Déposer une réclamation</WorkspaceButton>
        </div>
        {decision && <form className="ws-form ws-inline-form" onSubmit={submit}>
          {decision === "return" ? <div className="ws-grid">
            <label>État au retour<select name="condition"><option>État initial</option><option>Endommagé</option><option>Non rendu</option></select></label>
            <label>Caution<select name="deposit"><option>Restituée</option><option>Retenue</option><option>En litige</option></select></label>
          </div> : <label>Motif de la décision<textarea name="reason" rows={3} required={partner} /></label>}
          <div className="ws-actions"><WorkspaceButton type="submit" primary>Confirmer</WorkspaceButton><WorkspaceButton onClick={() => setDecision(null)}>Fermer</WorkspaceButton></div>
        </form>}
      </Panel>
    </Page>
  );
}

export function ClientProfilePage() {
  const { rentalId } = useParams();
  const { snapshot, base } = useWorkspace();
  const item = snapshot.rentals.find((row) => row.id === rentalId);
  return (
    <Page title="Fiche client" actions={<WorkspaceButton to={`${base}/demandes/${rentalId}`}>Retour à la demande</WorkspaceButton>}>
      <DemoNote />
      <Panel title={item?.renter ?? "Profil indisponible"}>
        {item ? <dl className="ws-facts"><div><dt>Ville</dt><dd>Tétouan</dd></div><div><dt>Avis</dt><dd>4,8 / 5</dd></div><div><dt>Locations terminées</dt><dd>12</dd></div></dl> : <Empty>Ce profil n’est pas disponible.</Empty>}
      </Panel>
    </Page>
  );
}

function ListingCard({ item, children }) {
  return (
    <article className="ws-listing">
      <div className="ws-listing-image"><img src={pictures[item.image] ?? drill} alt="" loading="lazy" /></div>
      <div className="ws-listing-body">
        <small>{item.category} · {item.city}</small>
        <h2>{item.name}</h2>
        <p><strong>{money.format(item.price)}</strong> / jour</p>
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
  const listings = snapshot.listings.filter((item) => item.archived === archived && matches(`${item.name} ${item.city} ${item.category}`));

  function toggle(id) {
    update((data) => ({ ...data, listings: data.listings.map((item) => item.id === id ? { ...item, archived: !item.archived } : item) }));
    setFeedback(archived ? "Annonce remise en ligne dans la maquette." : "Annonce archivée dans la maquette.");
    setConfirm("");
  }

  return (
    <Page title="Mes annonces" description="Modifiez vos tarifs et organisez votre catalogue."
      actions={<WorkspaceButton primary to={`${base}/ajouter-annonce`}><Plus size={18} /> Ajouter un équipement</WorkspaceButton>}>
      <DemoNote /><Feedback>{feedback}</Feedback>
      <div className="ws-tabs" aria-label="État des annonces">
        <button type="button" aria-pressed={!archived} onClick={() => { setArchived(false); setConfirm(""); }}>Actives</button>
        <button type="button" aria-pressed={archived} onClick={() => { setArchived(true); setConfirm(""); }}>Archivées</button>
      </div>
      {listings.length ? <div className="ws-card-grid">{listings.map((item) => (
        <ListingCard key={item.id} item={item}>
          {archived ? <WorkspaceButton onClick={() => toggle(item.id)}>Réactiver</WorkspaceButton> : <>
            <WorkspaceButton to={`${base}/annonces/${item.id}/modifier`}>Modifier</WorkspaceButton>
            <WorkspaceButton to={`${base}/premium?listing=${item.id}`}>Premium</WorkspaceButton>
            {confirm === item.id ? <>
              <WorkspaceButton onClick={() => toggle(item.id)}>Confirmer l’archivage</WorkspaceButton>
              <WorkspaceButton onClick={() => setConfirm("")}>Annuler</WorkspaceButton>
            </> : <WorkspaceButton onClick={() => setConfirm(item.id)}>Archiver</WorkspaceButton>}
          </>}
        </ListingCard>
      ))}</div> : <Panel><Empty>Aucune annonce à afficher dans cet onglet.</Empty></Panel>}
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
    if (!values.name.trim() || !values.city.trim() || !values.category.trim()) return;
    const patch = { name: values.name.trim(), city: values.city.trim(), category: values.category.trim(),
      price: Number(values.price), caution: Number(values.caution) };
    update((data) => ({ ...data, listings: data.listings.map((listing) => listing.id === listingId ? { ...listing, ...patch } : listing) }));
    navigate(`${base}/annonces`);
  }

  return (
    <Page title="Modifier une annonce" actions={<WorkspaceButton to={`${base}/annonces`}>Retour aux annonces</WorkspaceButton>}>
      <DemoNote />
      {item ? <Panel title={item.name}><form className="ws-form" onSubmit={submit}>
        <div className="ws-grid">
          <label>Nom<input name="name" defaultValue={item.name} required maxLength={120} /></label>
          <label>Catégorie<input name="category" defaultValue={item.category} required maxLength={80} /></label>
          <label>Ville<input name="city" defaultValue={item.city} required maxLength={80} /></label>
          <label>Prix par jour (MAD)<input name="price" type="number" min="0.01" step="0.01" defaultValue={item.price} required /></label>
          <label>Caution (MAD)<input name="caution" type="number" min="0" step="0.01" defaultValue={item.caution} required /></label>
        </div>
        <div className="ws-actions"><WorkspaceButton type="submit" primary>Enregistrer les modifications</WorkspaceButton></div>
      </form></Panel> : <Panel><Empty>Annonce introuvable.</Empty></Panel>}
    </Page>
  );
}

export function FavoritesPage() {
  const { snapshot, update, matches } = useWorkspace();
  const [selected, setSelected] = useState("");
  const favorites = snapshot.listings.filter((item) => snapshot.favorites.includes(item.id) && !item.archived && matches(`${item.name} ${item.city}`));
  const detail = favorites.find((item) => item.id === selected);
  return <Page title="Favoris" description="Retrouvez les équipements que vous avez enregistrés."
    actions={<WorkspaceButton to="/" primary><Search size={17} /> Explorer les annonces</WorkspaceButton>}>
    <DemoNote />
    {detail && <Panel title={detail.name} action={<WorkspaceButton onClick={() => setSelected("")}>Fermer la fiche</WorkspaceButton>}>
      <dl className="ws-facts"><div><dt>Localisation</dt><dd>{detail.city}</dd></div><div><dt>Tarif journalier</dt><dd>{money.format(detail.price)}</dd></div><div><dt>Caution</dt><dd>{money.format(detail.caution)}</dd></div></dl>
    </Panel>}
    {favorites.length ? <div className="ws-card-grid">{favorites.map((item) => <ListingCard key={item.id} item={item}>
      <WorkspaceButton onClick={() => setSelected(item.id)}>Voir la fiche</WorkspaceButton>
      <WorkspaceButton onClick={() => update((data) => ({ ...data, favorites: data.favorites.filter((id) => id !== item.id) }))}><Heart size={16} /> Retirer des favoris</WorkspaceButton>
    </ListingCard>)}</div> : <Panel><Empty>Aucun équipement favori à afficher.</Empty></Panel>}
  </Page>;
}

export function MessagesPage() {
  const { role, snapshot, update, matches } = useWorkspace();
  const [feedback, setFeedback] = useState("");
  const participant = roleIsPartner(role) ? "Salma E." : "Atelier du Nord";
  const [query] = useSearchParams();
  const rentalId = query.get("rental") ?? "1042";
  const rental = snapshot.rentals.find((item) => item.id === rentalId);
  const listing = snapshot.listings.find((item) => item.id === rental?.listing);
  const messages = snapshot.messages.filter((message) => (message.rental ?? "1042") === rentalId && matches(message.text));

  function send(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = new FormData(form).get("message").trim();
    if (!text) return;
    const time = new Date().toLocaleTimeString("fr-MA", { hour: "2-digit", minute: "2-digit" });
    update((data) => ({ ...data, messages: [...data.messages, { id: crypto.randomUUID(), rental: rentalId, text, role, time }] }));
    form.reset();
    setFeedback("Message ajouté à la conversation de démonstration.");
  }

  return <Page title="Messages" description="Échangez à propos d’une demande ou d’une location.">
    <DemoNote />
    <Panel title={participant}>
      <p className="ws-muted">{listing?.name ?? "Conversation de démonstration"}</p>
      <div className="ws-messages">{messages.map((message) => <article className={message.role === role ? "ws-message ws-message--mine" : "ws-message"} key={message.id}>
        <small>{message.role === role ? "Vous" : participant} · {message.time}</small><p>{message.text}</p>
      </article>)}</div>
      {messages.length === 0 && <Empty>Aucun message à afficher.</Empty>}
      <Feedback>{feedback}</Feedback>
      <form className="ws-form ws-inline-form" onSubmit={send}>
        <label>Votre message<textarea name="message" required rows={3} maxLength={2000} /></label>
        <div className="ws-actions"><WorkspaceButton primary type="submit">Envoyer le message <ArrowRight size={17} /></WorkspaceButton></div>
      </form>
    </Panel>
  </Page>;
}

function FormPage({ kind }) {
  const { snapshot, role, update } = useWorkspace();
  const [feedback, setFeedback] = useState("");
  const [requested] = useSearchParams();
  const settings = snapshot.profiles[role] ?? {};
  const availableRentals = snapshot.rentals.filter((item) => kind !== "review" || (
    item.status === "Terminée" && !snapshot.reviews.some((review) => review.role === role && review.rental === item.id)
  ));
  const listings = snapshot.listings.filter((item) => !item.archived);
  const titles = { review: "Avis", claim: "Réclamations", premium: "Mise en avant Premium", settings: "Paramètres" };
  const descriptions = {
    review: "Partagez votre expérience après une location terminée.",
    claim: "Présentez le problème et associez-le au dossier concerné.",
    premium: "Choisissez une annonce et une durée de mise en avant.",
    settings: "Gérez vos préférences et les informations de votre profil.",
  };
  const formId = `ws-form-${kind}`;
  const hasChoices = kind === "premium" ? listings.length > 0 :
    kind === "review" || kind === "claim" ? availableRentals.length > 0 : true;

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (kind === "claim") {
      const { attachment, ...fields } = values;
      update((data) => ({ ...data, claims: [...data.claims, { ...fields, role, id: crypto.randomUUID(), attachmentName: attachment?.name }] }));
      setFeedback("Réclamation enregistrée dans la maquette.");
    }
    if (kind === "review") {
      update((data) => ({ ...data, reviews: [...data.reviews, { ...values, role, id: crypto.randomUUID() }] }));
      setFeedback("Avis enregistré dans la maquette.");
    }
    if (kind === "settings") {
      update((data) => ({ ...data, profiles: { ...data.profiles, [role]: { ...values, alerts: values.alerts === "on" } } }));
      setFeedback("Préférences enregistrées dans ce navigateur.");
    }
    if (kind === "premium") {
      update((data) => ({ ...data, promotion: { ...values, status: "En attente" } }));
      setFeedback("Demande Premium enregistrée dans la maquette.");
    }
    if (kind !== "settings") form.reset();
  }

  return <Page title={titles[kind]} description={descriptions[kind]}>
    <DemoNote /><Feedback>{feedback}</Feedback>
    {kind === "review" && snapshot.reviews.filter((item) => item.role === role).length > 0 && <Panel title="Avis enregistrés">
      <ul className="ws-recap">{snapshot.reviews.filter((item) => item.role === role).map((item) => <li key={item.id}>Réservation #{item.rental} · {item.rating}/5 · {item.comment}</li>)}</ul>
    </Panel>}
    {kind === "claim" && snapshot.claims.filter((item) => item.role === role).length > 0 && <Panel title="Mes réclamations">
      <ul className="ws-recap">{snapshot.claims.filter((item) => item.role === role).map((item) => <li key={item.id}>{item.subject} · Réservation #{item.rental} · En attente {item.attachmentName && `· ${item.attachmentName}`}</li>)}</ul>
    </Panel>}
    {kind === "premium" && snapshot.promotion && <Panel title="Dernière demande">
      <p>{snapshot.listings.find((item) => item.id === snapshot.promotion.listing)?.name} · {snapshot.promotion.duration} · <Status>{snapshot.promotion.status}</Status></p>
    </Panel>}
    <Panel title={kind === "settings" ? "Profil et alertes" : kind === "review" ? "Donner un avis" : kind === "claim" ? "Nouvelle réclamation" : "Nouvelle demande"}>
      {hasChoices ? <form id={formId} className="ws-form" onSubmit={submit}>
        {(kind === "review" || kind === "claim") && <label>Réservation<select name="rental" defaultValue={availableRentals.some((item) => item.id === requested.get("rental")) ? requested.get("rental") : availableRentals[0]?.id}>
          {availableRentals.map((item) => <option value={item.id} key={item.id}>#{item.id} · {snapshot.listings.find((listing) => listing.id === item.listing)?.name}</option>)}
        </select></label>}
        {kind === "review" && <>
          <div className="ws-grid">
            <label>Sympathie<select name="rating">{[5, 4, 3, 2, 1].map((number) => <option key={number}>{number}</option>)}</select></label>
            {!roleIsPartner(role) && <label>État de l’outil<select name="toolRating">{[5, 4, 3, 2, 1].map((number) => <option key={number}>{number}</option>)}</select></label>}
          </div>
          <label>Commentaire<textarea name="comment" rows={4} required /></label>
        </>}
        {kind === "claim" && <>
          <label>Sujet<input name="subject" maxLength={120} required /></label>
          <label>Motif<select name="reason"><option>Caution contestée</option><option>Objet endommagé</option><option>Objet non rendu</option><option>Autre</option></select></label>
          <label>Description<textarea name="description" rows={4} required /></label>
          <label>Justificatif facultatif<input name="attachment" type="file" accept="image/jpeg,image/png,application/pdf" /></label>
        </>}
        {kind === "settings" && <>
          <div className="ws-grid">
            <label>Surnom<input name="name" defaultValue={settings.name ?? ""} placeholder={roleIsPartner(role) ? "Atelier du Nord" : "Salma"} required /></label>
            <label>Ville<input name="city" defaultValue={settings.city ?? "Tétouan"} required /></label>
            <label>Catégorie suivie<select name="category" defaultValue={settings.category ?? "Toutes"}><option>Toutes</option><option>Bricolage</option><option>Réparation</option><option>Jardinage</option></select></label>
          </div>
          <label className="ws-check"><input type="checkbox" name="alerts" defaultChecked={settings.alerts} /> Recevoir les alertes du catalogue</label>
        </>}
        {kind === "premium" && <>
          <label>Annonce<select name="listing" defaultValue={listings.some((item) => item.id === requested.get("listing")) ? requested.get("listing") : listings[0]?.id}>
            {listings.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
          </select></label>
          <label>Durée<select name="duration"><option>1 semaine</option><option>15 jours</option><option>1 mois</option></select></label>
          <p className="ws-muted">Un administrateur doit valider la demande avant la mise en avant.</p>
        </>}
        <div className="ws-actions"><WorkspaceButton primary type="submit">{kind === "settings" ? <Settings size={16} /> : kind === "premium" ? <Sparkles size={16} /> : null}{kind === "settings" ? "Enregistrer les paramètres" : kind === "review" ? "Envoyer mon avis" : "Envoyer la demande"}</WorkspaceButton></div>
      </form> : <Empty>{kind === "review" ? "Aucune location terminée à évaluer." : "Aucun élément éligible pour le moment."}</Empty>}
    </Panel>
  </Page>;
}

export function ReviewsPage() { return <FormPage kind="review" />; }
export function ClaimsPage() { return <FormPage kind="claim" />; }
export function PremiumPage() { return <FormPage kind="premium" />; }
export function SettingsPage() { return <FormPage kind="settings" />; }
export function WorkspaceNotFound() {
  const { base } = useWorkspace();
  return <Page title="Page introuvable" actions={<WorkspaceButton to={`${base}/overview`}>Retour à la vue d’ensemble</WorkspaceButton>} />;
}
