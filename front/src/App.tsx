import {
  createContext,
  useContext,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ClipboardCheck,
  Drill,
  Handshake,
  Leaf,
  MapPin,
  PackageCheck,
  Search,
  Star,
  Wrench,
} from "lucide-react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import Layout from "./components/layout/Layout";
import AuthLayout from "./components/auth/AuthLayout";
import Connexion from "./components/auth/Connexion";
import Inscription from "./components/auth/Inscription";
import VerificationEmail from "./components/auth/VerificationEmail";
import MotDePasseOublie from "./components/auth/MotDePasseOublie";
import Hero from "./Hero";
import EvaluationPage from "./pages/public/EvaluationPage";
import {
  asset,
  categories,
  cities,
  localize,
  tools,
  type Copy,
  type Language,
  type Tool,
} from "./catalogue";

const AUTH_PATHS = new Set([
  "/connexion",
  "/inscription",
  "/mot-de-passe-oublie",
  "/verification-email",
]);

const LanguageContext = createContext<Language>("fr");
function useCopy() {
  const lang = useContext(LanguageContext);
  return { lang, t: (...value: Copy) => localize(value, lang) };
}

function getPreference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Preferences remain available for the current page. */
  }
}

function getLanguage(): Language {
  const lang = getPreference("kritool-language");
  return lang === "en" || lang === "ar" ? lang : "fr";
}

function SectionHeading({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="kt-section-heading">
      <div>
        <p className="kt-section-label">{label}</p>
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}

function ToolCard({ tool }: { tool: Tool }) {
  const { lang, t } = useCopy();
  return (
    <article className="kt-tool-card">
      <Link
        to={`/equipement/${tool.id}`}
        className={`kt-tool-image ${tool.category === "garden" ? "kt-image-cover" : ""}`}
        aria-label={localize(tool.name, lang)}
      >
        <img src={asset(tool.image)} alt="" loading="lazy" />
        <span
          className="kt-rating"
          aria-label={t(
            `Note ${tool.rating} sur 5`,
            `Rated ${tool.rating} out of 5`,
            `التقييم ${tool.rating} من 5`,
          )}
        >
          <Star size={13} />
          {tool.rating.toLocaleString(lang)}
        </span>
      </Link>
      <div className="kt-tool-body">
        <p className="kt-tool-brand">{tool.brand}</p>
        <h3>
          <Link to={`/equipement/${tool.id}`}>{localize(tool.name, lang)}</Link>
        </h3>
        <span className="kt-location">
          <MapPin size={15} />
          {localize(cities[tool.city], lang)}
        </span>
        <div className="kt-tool-price">
          <span>
            <strong>{tool.price} MAD</strong> / {t("jour", "day", "يوم")}
          </span>
          <Link
            to={`/equipement/${tool.id}`}
            className="kt-round-link"
            aria-label={t("Voir les détails", "View details", "عرض التفاصيل")}
          >
            <ArrowUpRight size={18} />
          </Link>
        </div>
      </div>
    </article>
  );
}

function Home() {
  const { t, lang } = useCopy();
  const icons = { diy: Drill, repair: Wrench, garden: Leaf };
  const steps = [
    [
      Search,
      t("Trouvez votre outil", "Find your tool", "اعثر على أداتك"),
      t(
        "Filtrez par ville ou par type de matériel.",
        "Filter by city or equipment type.",
        "صفّ النتائج حسب المدينة أو نوع المعدات.",
      ),
    ],
    [
      CalendarDays,
      t("Choisissez vos dates", "Choose your dates", "اختر التواريخ"),
      t(
        "Sélectionnez la durée adaptée à votre projet.",
        "Pick the rental period that fits your project.",
        "اختر مدة التأجير التي تناسب مشروعك.",
      ),
    ],
    [
      ClipboardCheck,
      t("Préparez la réservation", "Prepare your booking", "جهّز طلب الحجز"),
      t(
        "Vérifiez le récapitulatif et estimez le prix.",
        "Review your dates and estimate the price.",
        "راجع التواريخ والتكلفة التقديرية.",
      ),
    ],
    [
      PackageCheck,
      t("Récupérez le matériel", "Collect your equipment", "استلم المعدات"),
      t(
        "Convenez du retrait avec le propriétaire.",
        "Arrange pickup with the owner.",
        "اتفق مع المالك على موعد الاستلام.",
      ),
    ],
  ] as const;
  const reviews = [
    {
      name: "Salma",
      city: "tetouan",
      copy: [
        "J’ai trouvé une perceuse près de chez moi pour monter mes étagères le week-end.",
        "I found a drill close to home to put up my shelves over the weekend.",
        "وجدت مثقابًا بالقرب من منزلي لتركيب الرفوف في عطلة نهاية الأسبوع.",
      ],
    },
    {
      name: "Youssef",
      city: "rabat",
      copy: [
        "J’ai pu louer une ponceuse pour remettre ma table en état.",
        "I rented a sander to restore my table.",
        "تمكنت من استئجار أداة صنفرة لترميم طاولتي.",
      ],
    },
    {
      name: "Imane",
      city: "agadir",
      copy: [
        "La location m’a permis d’entretenir mon jardin avec le bon matériel.",
        "Renting gave me the right equipment to care for my garden.",
        "ساعدني الاستئجار في العناية بحديقتي بالمعدات المناسبة.",
      ],
    },
  ] as const;

  return (
    <>
      <Hero lang={lang} />
      <section id="categories" className="kt-section kt-container">
        <SectionHeading
          label={t("Les catégories", "Categories", "الفئات")}
          title={t(
            "Explorez par projet",
            "Explore by project",
            "استكشف حسب مشروعك",
          )}
        >
          <Link className="kt-text-link" to="/explorer">
            {t("Tout le catalogue", "Browse all tools", "جميع الأدوات")}{" "}
            <ArrowUpRight size={17} />
          </Link>
        </SectionHeading>
        <div className="kt-category-grid">
          {categories.map((category) => {
            const Icon = icons[category.id];
            return (
              <Link
                to={`/explorer?category=${category.id}`}
                key={category.id}
                className="kt-category-card"
              >
                <img src={asset(category.id)} alt="" loading="lazy" />
                <span className="kt-category-content">
                  <Icon size={24} />
                  <strong>{localize(category.title, lang)}</strong>
                  <span>{localize(category.detail, lang)}</span>
                </span>
                <ArrowUpRight className="kt-category-arrow" size={22} />
              </Link>
            );
          })}
        </div>
      </section>
      <section className="kt-section kt-section-muted">
        <div className="kt-container">
          <SectionHeading
            label={t("Le catalogue", "The catalogue", "الكتالوج")}
            title={t(
              "Équipements populaires",
              "Popular equipment",
              "المعدات الشائعة",
            )}
          >
            <Link className="kt-text-link" to="/explorer">
              {t("Voir les équipements", "View equipment", "عرض المعدات")}{" "}
              <ArrowUpRight size={17} />
            </Link>
          </SectionHeading>
          <div className="kt-tool-grid">
            {tools.slice(0, 4).map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        </div>
      </section>
      <section id="fonctionnement" className="kt-section kt-how">
        <div className="kt-container">
          <SectionHeading
            label={t("Comment ça marche", "How it works", "كيف يعمل")}
            title={t(
              "Louez en quatre étapes",
              "Rent in four steps",
              "استأجر في أربع خطوات",
            )}
          />
          <ol className="kt-steps">
            {steps.map(([Icon, title, text], index) => (
              <li key={title}>
                <span className="kt-step-icon">
                  <Icon size={23} />
                  <span>{index + 1}</span>
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="kt-section kt-container">
        <SectionHeading
          label={t("Partenaires", "Partners", "الشركاء")}
          title={t(
            "Qui propose du matériel ?",
            "Who lists equipment?",
            "من يعرض المعدات؟",
          )}
        />
        <div className="kt-partner-grid">
          <article className="kt-partner-card">
            <Drill size={23} />
            <h3>
              {t(
                "Bricoleurs locaux",
                "Local tool owners",
                "أصحاب الأدوات المحليون",
              )}
            </h3>
            <p>
              {t(
                "Des outils de proximité pour les petits travaux.",
                "Nearby tools for small projects.",
                "أدوات قريبة للأعمال الصغيرة.",
              )}
            </p>
          </article>
          <article className="kt-partner-card">
            <Wrench size={23} />
            <h3>
              {t("Ateliers de réparation", "Repair workshops", "ورش الإصلاح")}
            </h3>
            <p>
              {t(
                "Du matériel spécialisé pour réparer et entretenir.",
                "Specialist equipment for repairs and maintenance.",
                "معدات متخصصة للإصلاح والصيانة.",
              )}
            </p>
          </article>
          <article className="kt-partner-card">
            <Leaf size={23} />
            <h3>
              {t(
                "Magasins de jardinage",
                "Garden supply shops",
                "متاجر البستنة",
              )}
            </h3>
            <p>
              {t(
                "De l’équipement pour entretenir les espaces verts.",
                "Equipment for caring for outdoor spaces.",
                "معدات للعناية بالمساحات الخضراء.",
              )}
            </p>
          </article>
        </div>
        <div className="kt-partner-banner">
          <Handshake size={36} />
          <div>
            <h2>
              {t(
                "Votre matériel peut servir à d’autres",
                "Put your equipment to work",
                "شارك معداتك مع الآخرين",
              )}
            </h2>
            <p>
              {t(
                "Découvrez comment proposer vos outils à la location.",
                "Find out how to list your tools for rent.",
                "تعرّف على كيفية عرض أدواتك للتأجير.",
              )}
            </p>
          </div>
          <Link className="kt-button kt-button-orange" to="/partenaires">
            {t("Devenir partenaire", "Become a partner", "كن شريكًا")}{" "}
            <ArrowUpRight size={17} />
          </Link>
        </div>
      </section>
      <section className="kt-section kt-section-muted">
        <div className="kt-container">
          <SectionHeading
            label={t(
              "Exemples d’avis",
              "Sample reviews",
              "أمثلة على التقييمات",
            )}
            title={t(
              "Des outils pour les projets du quotidien",
              "Tools for everyday projects",
              "أدوات للمشاريع اليومية",
            )}
          />
          <div className="kt-reviews">
            {reviews.map((review) => (
              <figure key={review.name}>
                <div
                  className="kt-stars"
                  aria-label={t("5 étoiles", "5 stars", "خمس نجوم")}
                >
                  {Array.from({ length: 5 }, (_, index) => (
                    <Star key={index} size={15} />
                  ))}
                </div>
                <blockquote>{localize(review.copy, lang)}</blockquote>
                <figcaption>
                  <strong>{review.name}</strong> ·{" "}
                  {localize(cities[review.city], lang)}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

function Catalogue() {
  const { t, lang } = useCopy();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const category = params.get("category") ?? "";
  const city = params.get("city") ?? "";
  const sort = params.get("sort") ?? "";
  const normalize = (value: string) =>
    value
      .trim()
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();
  const needle = normalize(q);
  const matching = tools.filter(
    (tool) =>
      (!category || tool.category === category) &&
      (!city || tool.city === city) &&
      (!needle ||
        normalize(
          [...tool.name, tool.brand, ...cities[tool.city]].join(" "),
        ).includes(needle)),
  );
  if (sort === "price") matching.sort((a, b) => a.price - b.price);
  if (sort === "rating") matching.sort((a, b) => b.rating - a.rating);

  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true, preventScrollReset: true });
  }

  return (
    <section className="kt-section kt-container kt-page">
      <p className="kt-section-label">
        {t("Équipements", "Equipment", "المعدات")}
      </p>
      <h1>
        {t("Explorez le catalogue", "Explore the catalogue", "استكشف الكتالوج")}
      </h1>
      <div className="kt-filters">
        <label>
          {t("Recherche", "Search", "بحث")}
          <input
            type="search"
            value={q}
            onChange={(event) => filter("q", event.target.value)}
            placeholder={t(
              "Outil, marque, ville…",
              "Tool, brand, city…",
              "أداة، علامة، مدينة…",
            )}
          />
        </label>
        <label>
          {t("Catégorie", "Category", "الفئة")}
          <select
            value={category}
            onChange={(event) => filter("category", event.target.value)}
          >
            <option value="">
              {t("Toutes les catégories", "All categories", "جميع الفئات")}
            </option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {localize(item.title, lang)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Ville", "City", "المدينة")}
          <select
            value={city}
            onChange={(event) => filter("city", event.target.value)}
          >
            <option value="">
              {t("Toutes les villes", "All cities", "جميع المدن")}
            </option>
            {Object.entries(cities).map(([id, name]) => (
              <option key={id} value={id}>
                {localize(name, lang)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Trier par", "Sort by", "الترتيب حسب")}
          <select
            value={sort}
            onChange={(event) => filter("sort", event.target.value)}
          >
            <option value="">{t("Sélection", "Featured", "المميزة")}</option>
            <option value="price">
              {t("Prix croissant", "Lowest price", "السعر تصاعديًا")}
            </option>
            <option value="rating">
              {t("Mieux notés", "Top rated", "الأعلى تقييمًا")}
            </option>
          </select>
        </label>
      </div>
      <p className="kt-results-count" role="status">
        {t(
          `Résultats : ${matching.length}`,
          `Results: ${matching.length}`,
          `النتائج: ${matching.length}`,
        )}
      </p>
      {matching.length ? (
        <div className="kt-tool-grid">
          {matching.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      ) : (
        <div className="kt-empty">
          <Search size={28} />
          <h2>
            {t("Aucun outil trouvé", "No tools found", "لا توجد أدوات مطابقة")}
          </h2>
          <button
            className="kt-button kt-button-blue"
            type="button"
            onClick={() => setParams({})}
          >
            {t(
              "Réinitialiser les filtres",
              "Reset filters",
              "إعادة ضبط المرشحات",
            )}
          </button>
        </div>
      )}
    </section>
  );
}

function Detail() {
  const { id } = useParams();
  const { t, lang } = useCopy();
  const tool = tools.find((item) => item.id === id);
  if (!tool) return <NotFound />;
  return (
    <section className="kt-section kt-container kt-page">
      <Link className="kt-text-link" to="/explorer">
        {t("Retour au catalogue", "Back to catalogue", "العودة إلى الكتالوج")}
      </Link>
      <div className="kt-detail">
        <div
          className={`kt-detail-image ${tool.category === "garden" ? "kt-image-cover" : ""}`}
        >
          <img src={asset(tool.image)} alt={localize(tool.name, lang)} />
        </div>
        <div>
          <p className="kt-section-label">{tool.brand}</p>
          <h1>{localize(tool.name, lang)}</h1>
          <p>{localize(tool.description, lang)}</p>
          <p className="kt-location">
            <MapPin size={17} />
            {localize(cities[tool.city], lang)}
          </p>
          <p className="kt-detail-price">
            <strong>{tool.price} MAD</strong> / {t("jour", "day", "يوم")}
          </p>
          <Link
            className="kt-button kt-button-orange"
            to={`/reservation/${tool.id}`}
          >
            {t("Choisir mes dates", "Choose my dates", "اختر تواريخك")}{" "}
            <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </section>
  );
}

function localDate(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function Booking() {
  const { id } = useParams();
  const tool = tools.find((item) => item.id === id);
  return tool ? <BookingForm key={tool.id} tool={tool} /> : <NotFound />;
}

function BookingForm({ tool }: { tool: Tool }) {
  const { lang, t } = useCopy();
  const today = localDate();
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const days =
    start && end && start >= today && end >= start
      ? (Date.parse(end) - Date.parse(start)) / 86_400_000 + 1
      : 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (days > 0) setConfirmed(true);
  }

  return (
    <section className="kt-section kt-container kt-page">
      <Link to={`/equipement/${tool.id}`} className="kt-text-link">
        {t("Retour à l’équipement", "Back to equipment", "العودة إلى المعدات")}
      </Link>
      <div className="kt-booking">
        <p className="kt-section-label">
          {t("Réservation de démonstration", "Demo booking", "حجز تجريبي")}
        </p>
        <h1>{localize(tool.name, lang)}</h1>
        {confirmed ? (
          <div className="kt-confirmation" role="status">
            <Check size={24} />
            <h2>
              {t("Simulation terminée", "Demo completed", "اكتملت المحاكاة")}
            </h2>
            <p>
              {t(
                "Aucune réservation réelle et aucun paiement n’ont été effectués.",
                "No real booking or payment was made.",
                "لم يتم إجراء حجز فعلي أو دفع أي مبلغ.",
              )}
            </p>
            <Link className="kt-text-link" to="/explorer">
              {t(
                "Retour au catalogue",
                "Back to catalogue",
                "العودة إلى الكتالوج",
              )}
            </Link>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="kt-date-grid">
              <label>
                {t("Date de retrait", "Pickup date", "تاريخ الاستلام")}
                <input
                  type="date"
                  required
                  min={today}
                  value={start}
                  onChange={(event) => {
                    const date = event.target.value;
                    setStart(date);
                    if (end < date) setEnd("");
                  }}
                />
              </label>
              <label>
                {t("Date de retour", "Return date", "تاريخ الإرجاع")}
                <input
                  type="date"
                  required
                  min={start || today}
                  value={end}
                  onChange={(event) => setEnd(event.target.value)}
                />
              </label>
            </div>
            <p className="kt-booking-total" aria-live="polite">
              {t("Total estimé", "Estimated total", "الإجمالي التقديري")}
              <strong>{days ? `${days * tool.price} MAD` : "—"}</strong>
            </p>
            <button
              className="kt-button kt-button-orange"
              type="submit"
              disabled={!days}
            >
              {t(
                "Valider la simulation",
                "Confirm demo booking",
                "تأكيد الحجز التجريبي",
              )}
              <ArrowRight size={18} />
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function Partners() {
  const { t } = useCopy();
  return (
    <section className="kt-section kt-container kt-page">
      <div className="kt-partner-banner">
        <Handshake size={36} />
        <div>
          <p className="kt-section-label">
            {t("Partenaires", "Partners", "الشركاء")}
          </p>
          <h1>
            {t(
              "Proposez votre matériel à la location",
              "List your equipment for rent",
              "اعرض معداتك للتأجير",
            )}
          </h1>
          <p>
            {t(
              "Particuliers, ateliers et magasins de proximité peuvent partager leur équipement et convenir des modalités de retrait.",
              "Individuals, workshops and local shops can share equipment and arrange pickup.",
              "يمكن للأفراد والورش والمتاجر المحلية مشاركة معداتها والاتفاق على الاستلام.",
            )}
          </p>
        </div>
        <a
          className="kt-button kt-button-orange"
          href="mailto:contact@kritool.ma"
        >
          {t("Nous contacter", "Contact us", "تواصل معنا")}
        </a>
      </div>
    </section>
  );
}

function NotFound() {
  const { t } = useCopy();
  return (
    <section className="kt-section kt-container kt-page">
      <h1>{t("Page introuvable", "Page not found", "الصفحة غير موجودة")}</h1>
      <Link className="kt-text-link" to="/">
        {t("Retour à l’accueil", "Back to home", "العودة إلى الرئيسية")}
      </Link>
    </section>
  );
}

function AppPages() {
  const navigate = useNavigate();
  const location = useLocation();
  const authOpen = AUTH_PATHS.has(
    location.pathname.replace(/\/+$/, "").toLowerCase(),
  );
  const background = authOpen
    ? (location.state?.authBackground ?? "/")
    : location;
  const email = location.state?.email;
  const [lang, setLang] = useState(getLanguage);
  const { pathname, hash } = location;

  function openAuth(path: string, data: Record<string, string> = {}) {
    navigate(path, {
      replace: true,
      state: { ...data, authBackground: background },
      preventScrollReset: true,
    });
  }

  function closeAuth() {
    navigate(background, {
      replace: true,
      state: typeof background === "string" ? undefined : background.state,
      preventScrollReset: true,
    });
  }

  async function handleLogin(token: string) {
    const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
      /\/+$/,
      "",
    );
    const response = await fetch(`${apiBase}/profile`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("Profil indisponible. Recommence la connexion.");
    }

    const body = await response.json();
    const profile = body.user ?? body.utilisateur ?? body.data ?? body;
    if (profile.role !== "client" && profile.role !== "partenaire") {
      throw new Error("Aucun espace configuré pour le rôle de ce compte.");
    }

    localStorage.setItem("token", token);
    closeAuth();
  }

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    savePreference("kritool-language", lang);
  }, [lang]);

  useEffect(() => {
    if (authOpen) return;
    const frame = requestAnimationFrame(() => {
      if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
      else window.scrollTo(0, 0);
    });
    return () => cancelAnimationFrame(frame);
  }, [authOpen, pathname, hash]);

  return (
    <LanguageContext.Provider value={lang}>
      <a className="kt-skip-link" href="#kt-main">
        {localize(
          ["Aller au contenu", "Skip to content", "انتقل إلى المحتوى"],
          lang,
        )}
      </a>
      <Routes location={background}>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="/explorer" element={<Catalogue />} />
          <Route path="/equipement/:id" element={<Detail />} />
          <Route path="/reservation/:id" element={<Booking />} />
          <Route path="/evaluation/:token" element={<EvaluationPage />} />
          <Route path="/partenaires" element={<Partners />} />
          <Route
            path="/categories"
            element={<Navigate to="/#categories" replace />}
          />
          <Route
            path="/commentCaMarche"
            element={<Navigate to="/#fonctionnement" replace />}
          />
          <Route
            path="/devenirPartenir"
            element={<Navigate to="/partenaires" replace />}
          />
          <Route
            path="/devenirPartenaire"
            element={<Navigate to="/partenaires" replace />}
          />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>

      {authOpen && (
        <Routes>
          <Route element={<AuthLayout onClose={closeAuth} />}>
            <Route
              path="/connexion"
              element={
                <Connexion
                  onInscription={() => openAuth("/inscription")}
                  onMotDePasseOublie={() => openAuth("/mot-de-passe-oublie")}
                  onLogin={handleLogin}
                />
              }
            />
            <Route
              path="/inscription"
              element={
                <Inscription
                  onConnexion={() => openAuth("/connexion")}
                  onVerification={({
                    email: registeredEmail,
                  }: {
                    email: string;
                  }) =>
                    openAuth("/verification-email", { email: registeredEmail })
                  }
                />
              }
            />
            <Route
              path="/mot-de-passe-oublie"
              element={
                <MotDePasseOublie onConnexion={() => openAuth("/connexion")} />
              }
            />
            <Route
              path="/verification-email"
              element={
                email ? (
                  <VerificationEmail
                    email={email}
                    onConnexion={() => openAuth("/connexion")}
                  />
                ) : (
                  <Navigate
                    to="/connexion"
                    replace
                    state={{ authBackground: background }}
                  />
                )
              }
            />
          </Route>
        </Routes>
      )}
    </LanguageContext.Provider>
  );
}

export default function App() {
  return <AppPages />;
}
