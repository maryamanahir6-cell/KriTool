import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Banknote, BarChart3, CalendarDays, Handshake, Home, PieChart, ShieldCheck,
  Users,
} from 'lucide-react';
import {
  chargerTableauBord,
  type CategorieRevenuTableauBord,
  type IndicateurTableauBord,
  type PeriodeTableauBord,
  type PointEvolutionUtilisateursTableauBord,
  type TableauBordAdmin,
} from '../../features/administration/tableauBord.api';
import './TableauBordAdminPage.css';
import './RevenusAdminPage.css';

const PERIODES: { cle: PeriodeTableauBord; libelle: string }[] = [
  { cle: '7j', libelle: '7 derniers jours' },
  { cle: '30j', libelle: '30 derniers jours' },
  { cle: '12m', libelle: '12 derniers mois' },
];

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const COULEURS_CATEGORIES = ['#2867a9', '#26a875', '#d84da0', '#6b5bff', '#f4aa35', '#7c8798'];

const cartes = [
  { cle: 'utilisateurs_inscrits', titre: 'Utilisateurs inscrits', icone: Users, ton: 'total', href: '', monnaie: false, note: 'Comptes enregistrés' },
  { cle: 'partenaires_actifs', titre: 'Partenaires actifs', icone: Handshake, ton: 'commissions', href: '', monnaie: false, note: 'Comptes partenaires actifs' },
  { cle: 'reclamations', titre: 'Réclamations', icone: ShieldCheck, ton: 'premium', href: '/admin/claims', monnaie: false, note: 'Total des dossiers' },
  { cle: 'revenus_totaux', titre: 'Revenus totaux', icone: Banknote, ton: 'locations', href: '/admin/revenus', monnaie: true, note: 'Revenu cumulé de la plateforme' },
] as const;

const montant = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const entier = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

function message(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Une erreur est survenue pendant le chargement du tableau de bord.';
}

function horloge(date: Date) {
  const parts = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Casablanca',
  }).formatToParts(date);
  const lire = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? '';
  const jour = lire('weekday').replace(/\.$/, '');
  return `${jour.charAt(0).toUpperCase()}${jour.slice(1)}. ${lire('day')} ${lire('month')} ${lire('year')} | ${lire('hour')}:${lire('minute')}`;
}

function etiquetteDate(iso: string, mensuel: boolean) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const mois = MOIS[Number(match[2]) - 1] ?? match[2];
  return mensuel ? mois : `${Number(match[3])} ${mois}`;
}

function valeurAffichee(indicateur: IndicateurTableauBord | undefined, monnaie: boolean) {
  if (!indicateur) return '—';
  return monnaie ? `${montant.format(indicateur.valeur)} MAD` : entier.format(indicateur.valeur);
}

function Horloge() {
  const [date, setDate] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setDate(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <time className="k-board-clock" dateTime={date.toISOString()}>
      <CalendarDays size={18} aria-hidden="true" />
      {horloge(date)}
    </time>
  );
}

function EvolutionUtilisateurs({ points, mensuel }: {
  points: PointEvolutionUtilisateursTableauBord[];
  mensuel: boolean;
}) {
  const width = 800;
  const height = 220;
  const left = 54;
  const right = 18;
  const top = 14;
  const bottom = 34;
  const maximum = Math.max(0, ...points.flatMap(point => [point.clients, point.partenaires]));
  const plafondAxe = Math.ceil(maximum / 10) * 10 || 10;
  const x = (index: number) => points.length < 2
    ? (left + width - right) / 2
    : left + index * (width - left - right) / (points.length - 1);
  const y = (value: number) => top + (plafondAxe - value) * (height - top - bottom) / plafondAxe;
  const path = (key: 'clients' | 'partenaires') =>
    points.map((point, index) => `${index ? 'L' : 'M'} ${x(index)} ${y(point[key])}`).join(' ');
  const pas = Math.max(1, Math.ceil(points.length / 6));

  if (!points.length) return <p className="k-revenue-empty-chart">Aucune inscription sur cette période.</p>;

  return (
    <div className="k-revenue-chart-scroll">
      <svg className="k-revenue-chart" viewBox={`0 0 ${width} ${height}`} role="img"
        aria-label={`Évolution des inscriptions clients et partenaires, de ${etiquetteDate(points[0].date, mensuel)} à ${etiquetteDate(points[points.length - 1].date, mensuel)}`}>
        {Array.from({ length: 5 }, (_, index) => {
          const value = plafondAxe * (4 - index) / 4;
          const gridY = y(value);
          return (
            <g key={value} className="k-revenue-grid">
              <line x1={left} x2={width - right} y1={gridY} y2={gridY} />
              <text x={left - 9} y={gridY + 4} textAnchor="end">{Math.round(value).toLocaleString('fr-MA')}</text>
            </g>
          );
        })}
        <path className="k-board-user-line k-board-user-line--clients" d={path('clients')} />
        <path className="k-board-user-line k-board-user-line--partenaires" d={path('partenaires')} />
        {points.map((point, index) => (
          <g key={point.date}>
            <circle className="k-board-user-dot k-board-user-dot--clients" cx={x(index)} cy={y(point.clients)} r="3.5" />
            <circle className="k-board-user-dot k-board-user-dot--partenaires" cx={x(index)} cy={y(point.partenaires)} r="3.5" />
            {(index === 0 || index === points.length - 1 || index % pas === 0) && (
              <text className="k-revenue-date-label" x={x(index)} y={height - 10} textAnchor="middle">
                {etiquetteDate(point.date, mensuel)}
              </text>
            )}
          </g>
        ))}
      </svg>
      <table className="k-board-sr">
        <caption>Évolution des inscriptions clients et partenaires</caption>
        <thead><tr><th>Date</th><th>Clients inscrits</th><th>Partenaires inscrits</th></tr></thead>
        <tbody>{points.map(point => (
          <tr key={point.date}><td>{point.date}</td><td>{point.clients}</td><td>{point.partenaires}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function AnneauRevenus({ categories }: { categories: CategorieRevenuTableauBord[] }) {
  const rayon = 58;
  const tour = 2 * Math.PI * rayon;
  const total = categories.reduce((somme, categorie) => somme + categorie.montant, 0);
  const parts = categories.filter(categorie => categorie.montant > 0);
  const totalFormate = entier.format(Math.round(total));
  let curseur = 0;

  return (
    <svg className="k-board-donut" viewBox="0 0 180 180" role="img"
      aria-label={parts.length
        ? `Revenus par catégorie : ${parts.map(categorie => `${categorie.nom}, ${entier.format(Math.round(categorie.pourcentage))} pour cent`).join(', ')}`
        : 'Aucun revenu par catégorie'}>
      <circle cx="90" cy="90" r={rayon} fill="none" stroke="#edf1f6" strokeWidth="18" />
      {total > 0 && parts.map((categorie, index) => {
        const longueur = categorie.montant / total * tour;
        const element = (
          <circle key={`${categorie.categorie_id ?? 'autres'}-${categorie.nom}`} cx="90" cy="90" r={rayon}
            fill="none" stroke={COULEURS_CATEGORIES[index % COULEURS_CATEGORIES.length]}
            strokeWidth="18" strokeDasharray={`${longueur} ${tour - longueur}`}
            strokeDashoffset={-curseur} transform="rotate(-90 90 90)" />
        );
        curseur += longueur;
        return element;
      })}
      <text x="90" y="86" textAnchor="middle" className="k-board-donut-total">{totalFormate}</text>
      <text x="90" y="108" textAnchor="middle" className="k-board-donut-devise">MAD</text>
    </svg>
  );
}

function CarteIndicateur({
  titre, ton, href, monnaie, note, icone: Icone, indicateur, chargement,
}: {
  titre: string;
  ton: string;
  href: string;
  monnaie: boolean;
  note: string;
  icone: typeof Users;
  indicateur?: IndicateurTableauBord;
  chargement: boolean;
}) {
  const lecture = `${titre} : ${valeurAffichee(indicateur, monnaie)}`;
  const contenu = (
    <>
      <span className="k-revenue-stat-icon"><Icone size={20} aria-hidden="true" /></span>
      <div>
        <span>{titre}</span>
        {chargement ? <span className="k-board-skeleton k-board-skeleton--value" /> : (
          <strong>{valeurAffichee(indicateur, monnaie)}</strong>
        )}
        <small>{note}</small>
      </div>
    </>
  );
  const classe = `k-revenue-stat k-revenue-stat--${ton} k-board-revenue-stat`;
  if (href) return <Link className={classe} to={href} aria-label={`${lecture}. Ouvrir le détail`}>{contenu}</Link>;
  return <article className={classe} aria-label={lecture}>{contenu}</article>;
}

export default function TableauBordAdminPage() {
  const [periode, setPeriode] = useState<PeriodeTableauBord>('7j');
  const [donnees, setDonnees] = useState<TableauBordAdmin | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setChargement(true);
    setErreur(null);
    setDonnees(null);
    chargerTableauBord(periode, controller.signal)
      .then(resultat => {
        setDonnees(resultat);
        setChargement(false);
      })
      .catch(cause => {
        if (controller.signal.aborted) return;
        setErreur(message(cause));
        setChargement(false);
      });
    return () => controller.abort();
  }, [periode]);

  const indicateurs = donnees?.indicateurs;
  const mensuel = (donnees?.periode.cle ?? periode) === '12m';

  return (
    <section className="k-board" aria-busy={chargement}>
      <header className="k-board-head">
        <div className="k-board-title">
          <span className="k-board-home" aria-hidden="true"><Home size={22} /></span>
          <div>
            <h1>Tableau de bord</h1>
            <p>Vue d’ensemble de votre plateforme KriTool</p>
          </div>
        </div>
        <Horloge />
      </header>

      {erreur && <p className="k-board-error" role="alert">{erreur}</p>}

      <div className="k-board-kpis k-revenue-stats">
        {cartes.map(carte => (
          <CarteIndicateur key={carte.cle} {...carte} chargement={chargement}
            indicateur={indicateurs?.[carte.cle]} />
        ))}
      </div>

      <div className="k-board-charts">
        <section className="k-admin-panel k-revenue-panel k-board-evolution" aria-labelledby="evolution-clients-partenaires" aria-busy={chargement}>
          <div className="k-admin-panel-head">
            <h2 id="evolution-clients-partenaires"><BarChart3 size={18} aria-hidden="true" /> Évolution des clients et partenaires</h2>
            {chargement && <span role="status">Actualisation…</span>}
            <label className="k-board-period">
              <span className="k-board-sr">Période</span>
              <select value={periode} onChange={event => setPeriode(event.target.value as PeriodeTableauBord)}>
                {PERIODES.map(option => <option key={option.cle} value={option.cle}>{option.libelle}</option>)}
              </select>
            </label>
          </div>
          <div className="k-revenue-legend k-board-user-legend" aria-hidden="true">
            <span className="clients">Clients</span><span className="partenaires">Partenaires</span>
          </div>
          {chargement && !donnees
            ? <span className="k-board-skeleton k-board-skeleton--chart" />
            : <EvolutionUtilisateurs points={donnees?.evolution_clients_partenaires ?? []} mensuel={mensuel} />}
        </section>

        <section className="k-admin-panel k-revenue-panel k-board-categories" aria-labelledby="revenus-categorie" aria-busy={chargement}>
          <div className="k-admin-panel-head">
            <h2 id="revenus-categorie"><PieChart size={18} aria-hidden="true" /> Revenus par catégorie</h2>
            <Link className="k-board-all" to="/admin/revenus">Voir tout <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          {chargement && !donnees ? <span className="k-board-skeleton k-board-skeleton--chart" /> : (
            <div className="k-board-category-content">
              <AnneauRevenus categories={donnees?.revenus_par_categorie ?? []} />
              {donnees?.revenus_par_categorie.length ? (
                <ul className="k-board-category-legend">
                  {donnees.revenus_par_categorie.map((categorie, index) => (
                    <li key={`${categorie.categorie_id ?? 'autres'}-${categorie.nom}`}>
                      <span className="k-board-category-dot" style={{ background: COULEURS_CATEGORIES[index % COULEURS_CATEGORIES.length] }} />
                      <span className="k-board-category-name">{categorie.nom}</span>
                      <span className="k-board-category-amount">{entier.format(Math.round(categorie.montant))} MAD</span>
                      <span className="k-board-category-percent">{entier.format(Math.round(categorie.pourcentage))}%</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="k-board-category-empty">Aucune catégorie de revenu à afficher.</p>}
            </div>
          )}
        </section>
      </div>
    </section>
  );
}
