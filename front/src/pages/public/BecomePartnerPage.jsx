import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight, Check, Package, Sparkles, Users } from "lucide-react";
import { getSessionToken } from "../../features/auth/sessionToken";
import drill from "../../assets/drill.webp";
import "./BecomePartnerPage.css";

const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
  /\/+$/,
  "",
);
const initialForm = {
  surnom: "",
  telephone: "",
  adresse: "",
  ville: "",
  conditions: false,
};

function PartnerStory() {
  return (
    <aside className="kt-partner-story" aria-labelledby="partner-story-title">
      <div className="kt-partner-story__glow" aria-hidden="true" />
      <div className="kt-partner-story__topline">
        <Sparkles size={15} /> L’espace partenaire
      </div>
      <h2 id="partner-story-title">
        <span></span>
        <strong>Transformez vos outils en opportunités.</strong>
      </h2>
      <p className="kt-partner-story__lead">
        Une vitrine simple pour partager votre matériel avec les personnes qui
        en ont besoin.
      </p>
      <div className="kt-partner-scene" aria-hidden="true">
        <div className="kt-partner-scene__orbit kt-partner-scene__orbit--one" />
        <div className="kt-partner-scene__orbit kt-partner-scene__orbit--two" />
        <div
          className="hero-tool"
          data-tool="perceuse"
          style={{
            "--tool-angle": "-14deg",
            "--tool-duration": "6.6s",
            "--tool-delay": "0s",
          }}
        >
          <div className="hero-tool__lift">
            <img className="hero-tool__image" src={drill} alt="" width={333} height={344} draggable="false" />
          </div>
        </div>
        <div className="kt-partner-scene__badge kt-partner-scene__badge--top">
          <Package size={15} /> Publiez
        </div>
        <div className="kt-partner-scene__badge kt-partner-scene__badge--left">
          <Users size={15} /> Recevez
        </div>
        <div className="kt-partner-scene__badge kt-partner-scene__badge--right">
          <ArrowUpRight size={15} /> Développez
        </div>
      </div>
      <ul className="kt-partner-story__benefits">
        <li>
          <Check size={16} /> Gérez vos annonces depuis un seul espace
        </li>
        <li>
          <Check size={16} /> Échangez avec des clients de votre ville
        </li>
        <li>
          <Check size={16} /> Gardez aussi votre espace client
        </li>
      </ul>
    </aside>
  );
}

export default function BecomePartnerPage() {
  const navigate = useNavigate();
  const token = getSessionToken();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(Boolean(token));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    fetch(`${apiBase}/profile`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Votre session a expiré. Reconnectez-vous.");
        const body = await response.json();
        const user = body.user ?? body.utilisateur ?? body.data ?? body;
        setProfile(user);
        setForm((current) => ({
          ...current,
          ...Object.fromEntries(
            ["surnom", "telephone", "adresse", "ville"].map((key) => [
              key,
              user[key] || "",
            ]),
          ),
        }));
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token]);

  const update = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`${apiBase}/profile/partenaire`, {
        method: "PATCH",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(
          body.message ||
            Object.values(body.errors || {})[0]?.[0] ||
            "Impossible d’activer le profil.",
        );
      navigate("/partner/overview", { replace: true });
    } catch (reason) {
      setError(reason.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!token)
    return (
      <section className="kt-section kt-container kt-partner-activation kt-partner-activation--guest">
        <div>
          <p className="kt-section-label">ESPACE PARTENAIRE</p>
          <h1>Devenir partenaire</h1>
          <p>
            Connectez-vous pour activer votre profil partenaire et publier vos
            équipements.
          </p>
          <div className="kt-partner-activation__actions">
            <Link
              className="kt-button kt-button-orange"
              to="/connexion"
              state={{ authBackground: "/devenirPartenaire" }}
            >
              Se connecter
            </Link>
            <Link
              className="kt-button"
              to="/inscription"
              state={{ authBackground: "/devenirPartenaire" }}
            >
              Créer un compte
            </Link>
          </div>
        </div>
        <PartnerStory />
      </section>
    );
  if (loading)
    return (
      <section className="kt-section kt-container">
        <p role="status">Chargement de votre profil…</p>
      </section>
    );
  if (profile?.role === "partenaire" || profile?.roles?.includes("partenaire"))
    return (
      <section className="kt-section kt-container kt-partner-activation">
        <div>
          <p className="kt-section-label">ESPACE PARTENAIRE</p>
          <h1>Profil partenaire déjà activé</h1>
          <p>Votre espace partenaire est prêt.</p>
          <Link className="kt-button kt-button-orange" to="/partner/overview">
            Accéder à l’espace partenaire
          </Link>
        </div>
        <PartnerStory />
      </section>
    );

  return (
    <section className="kt-section kt-container kt-partner-activation">
      <div className="kt-partner-activation__form-column">
        <div className="kt-partner-activation__intro">
          <p className="kt-section-label">ESPACE PARTENAIRE</p>
          <h1>Activez votre profil partenaire</h1>
          <p>
            Partagez vos équipements, recevez des demandes et gérez vos
            locations depuis votre nouvel espace.
          </p>
        </div>
        <form className="kt-partner-activation__form" onSubmit={submit}>
          <div className="kt-partner-activation__grid">
            <label>
              Surnom public
              <input
                name="surnom"
                value={form.surnom}
                onChange={update}
                required
                maxLength={50}
                placeholder="Ex. Atelier du Nord"
              />
            </label>
            <label>
              Téléphone
              <input
                name="telephone"
                value={form.telephone}
                onChange={update}
                required
                maxLength={20}
              />
            </label>
            <label>
              Adresse
              <input
                name="adresse"
                value={form.adresse}
                onChange={update}
                required
                maxLength={255}
              />
            </label>
            <label>
              Ville
              <input
                name="ville"
                value={form.ville}
                onChange={update}
                required
                maxLength={80}
              />
            </label>
          </div>
          {error && (
            <p className="kt-partner-activation__error" role="alert">
              {error}
            </p>
          )}
          <label className="kt-partner-activation__check">
            <input
              type="checkbox"
              name="conditions"
              checked={form.conditions}
              onChange={update}
              required
            />
            <span>
              J’accepte les conditions de mise à disposition des équipements et
              confirme l’exactitude de mes informations.
            </span>
          </label>
          <button
            className="kt-button kt-button-orange"
            type="submit"
            disabled={submitting}
          >
            {submitting ? "Activation…" : "Activer mon profil partenaire"}
          </button>
        </form>
      </div>
      <PartnerStory />
    </section>
  );
}
