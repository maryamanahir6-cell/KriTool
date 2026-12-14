import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getSessionToken } from '../../features/auth/sessionToken';
import {
  CalendarDays, ChevronLeft, ChevronRight, Coins, Crown, Home, RefreshCw, Star, TrendingUp,
} from 'lucide-react';
import {
  chargerEvolutionRevenus, chargerStatistiquesRevenus, chargerTransactionsRevenus,
  type FiltresRevenus, type PageTransactionsRevenus, type PointEvolutionRevenus,
  type StatistiquesRevenus,
} from '../../features/administration/revenus.api';
import './RevenusAdminPage.css';

const argent = new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 2 });
const dateCourte = new Intl.DateTimeFormat('fr-MA', { day: '2-digit', month: '2-digit', timeZone: 'Africa/Casablanca' });
const dateHeure = new Intl.DateTimeFormat('fr-MA', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  timeZone: 'Africa/Casablanca',
});

function aujourdHui() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function message(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Une erreur est survenue pendant le chargement des revenus.';
}

function formatDate(value: string, formatter: Intl.DateTimeFormat) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : formatter.format(date);
}

function Evolution({ points }: { points: PointEvolutionRevenus[] }) {
  const width = 800;
  const height = 220;
  const left = 54;
  const right = 18;
  const top = 14;
  const bottom = 34;
  const max = Math.max(1, ...points.flatMap(point => [point.revenus_locations, point.revenus_premium, point.revenu_total]));
  const ceiling = Math.ceil(max / 1000) * 1000 || 1000;
  const x = (index: number) => points.length < 2
    ? (left + width - right) / 2
    : left + index * (width - left - right) / (points.length - 1);
  const y = (value: number) => top + (ceiling - value) * (height - top - bottom) / ceiling;
  const path = (key: 'revenus_locations' | 'revenus_premium' | 'revenu_total') =>
    points.map((point, index) => `${index ? 'L' : 'M'} ${x(index)} ${y(point[key])}`).join(' ');
  const ticks = 4;

  if (!points.length) return <p className="k-revenue-empty-chart">Aucun revenu encaissé sur cette période.</p>;

  return (
    <div className="k-revenue-chart-scroll">
      <svg className="k-revenue-chart" viewBox={`0 0 ${width} ${height}`} role="img"
        aria-label="Évolution des commissions de location, revenus Premium et revenus totaux">
        {Array.from({ length: ticks + 1 }, (_, index) => {
          const value = ceiling * (ticks - index) / ticks;
          const gridY = y(value);
          return (
            <g key={value} className="k-revenue-grid">
              <line x1={left} x2={width - right} y1={gridY} y2={gridY} />
              <text x={left - 9} y={gridY + 4} textAnchor="end">{Math.round(value).toLocaleString('fr-MA')}</text>
            </g>
          );
        })}
        <path className="k-revenue-line k-revenue-line--locations" d={path('revenus_locations')} />
        <path className="k-revenue-line k-revenue-line--premium" d={path('revenus_premium')} />
        <path className="k-revenue-line k-revenue-line--total" d={path('revenu_total')} />
        {points.map((point, index) => (
          <g key={point.date}>
            <circle className="k-revenue-dot k-revenue-dot--locations" cx={x(index)} cy={y(point.revenus_locations)} r="3.5" />
            <circle className="k-revenue-dot k-revenue-dot--premium" cx={x(index)} cy={y(point.revenus_premium)} r="3.5" />
            <circle className="k-revenue-dot k-revenue-dot--total" cx={x(index)} cy={y(point.revenu_total)} r="3.5" />
            {(index === 0 || index === points.length - 1 || index % Math.ceil(points.length / 6) === 0) && (
              <text className="k-revenue-date-label" x={x(index)} y={height - 10} textAnchor="middle">
                {formatDate(point.date, dateCourte)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function RevenusAdminPage() {
  const [mode, setMode] = useState<'aujourd_hui' | 'personnalise'>('aujourd_hui');
  const [dateDebut, setDateDebut] = useState(aujourdHui);
  const [dateFin, setDateFin] = useState(aujourdHui);
  const [filtres, setFiltres] = useState<FiltresRevenus>({ filtre: 'aujourd_hui' });
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState<StatistiquesRevenus>();
  const [evolution, setEvolution] = useState<PointEvolutionRevenus[]>([]);
  const [transactions, setTransactions] = useState<PageTransactionsRevenus>();
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');
  const [tentative, setTentative] = useState(0);
  const filtresInvalides = mode === 'personnalise' && (!dateDebut || !dateFin || dateFin < dateDebut);
  const icones = useMemo(() => [
    { Icon: Home, label: 'Volume des locations', value: stats?.montant_locations, className: 'locations', note: 'Montant payé avant commission' },
    { Icon: Star, label: 'Commissions (6 %)', value: stats?.commissions_locations, className: 'commissions', note: 'Sur les locations' },
    { Icon: Crown, label: 'Revenus Premium', value: stats?.revenus_premium, className: 'premium', note: 'Paiements Premium' },
    { Icon: Coins, label: 'Revenu total', value: stats?.revenu_total_plateforme, className: 'total', note: 'Revenu de la plateforme' },
  ], [stats]);

  useEffect(() => {
    const controller = new AbortController();
    setChargement(true);
    setErreur('');
    Promise.all([
      chargerStatistiquesRevenus(filtres, controller.signal),
      chargerEvolutionRevenus(filtres, controller.signal),
      chargerTransactionsRevenus(filtres, page, controller.signal),
    ]).then(([nouvellesStats, nouveauxPoints, nouvellesTransactions]) => {
      if (controller.signal.aborted) return;
      setStats(nouvellesStats);
      setEvolution(nouveauxPoints);
      setTransactions(nouvellesTransactions);
    }).catch(cause => {
      if (!controller.signal.aborted) setErreur(message(cause));
    }).finally(() => {
      if (!controller.signal.aborted) setChargement(false);
    });
    return () => controller.abort();
  }, [filtres, page, tentative]);

  function appliquer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setFiltres(mode === 'aujourd_hui'
      ? { filtre: 'aujourd_hui' }
      : { filtre: 'personnalise', date_debut: dateDebut, date_fin: dateFin });
  }

  return (
    <>
      <header className="k-admin-heading">
        <h1>Gestion des revenus</h1>
        <p>Suivez les revenus encaissés de la plateforme.</p>
      </header>
      <form className="k-revenue-filters" onSubmit={appliquer}>
        <div className="k-revenue-presets" aria-label="Période des revenus">
          <button type="button" className="k-admin-button" aria-pressed={mode === 'aujourd_hui'}
            onClick={() => setMode('aujourd_hui')}>
            <CalendarDays size={16} aria-hidden="true" /> Aujourd’hui
          </button>
          <button type="button" className="k-admin-button" aria-pressed={mode === 'personnalise'}
            onClick={() => setMode('personnalise')}>
            <CalendarDays size={16} aria-hidden="true" /> Personnalisée
          </button>
        </div>
        <div className="k-revenue-date-fields">
          <label>Du :
            <input type="date" value={dateDebut} onChange={event => setDateDebut(event.target.value)} disabled={mode !== 'personnalise'} />
          </label>
          <label>Au :
            <input type="date" value={dateFin} onChange={event => setDateFin(event.target.value)} disabled={mode !== 'personnalise'} />
          </label>
          <button className="k-admin-button k-admin-primary" type="submit" disabled={chargement || filtresInvalides}>
            <RefreshCw size={16} aria-hidden="true" /> Appliquer
          </button>
        </div>
      </form>

      {filtresInvalides && <p className="k-admin-error" role="alert">Choisissez une période valide, avec une date de fin égale ou postérieure à la date de début.</p>}
      {erreur && (
        <div className="k-admin-error" role="alert">
          <p>{erreur}</p>
          <div className="k-admin-actions">
            {!getSessionToken() && <Link className="k-admin-button" to="/connexion">Se connecter</Link>}
            <button type="button" className="k-admin-button" onClick={() => setTentative(value => value + 1)}>Réessayer</button>
          </div>
        </div>
      )}

      <section className="k-revenue-stats" aria-label="Indicateurs des revenus" aria-busy={chargement}>
        {icones.map(({ Icon, label, value, className, note }) => (
          <article className={`k-revenue-stat k-revenue-stat--${className}`} key={label}>
            <span className="k-revenue-stat-icon"><Icon size={20} aria-hidden="true" /></span>
            <div><span>{label}</span><strong>{value == null ? '—' : argent.format(value)}</strong><small>{note}</small></div>
          </article>
        ))}
      </section>

      <section className="k-admin-panel k-revenue-panel k-revenue-chart-panel" aria-busy={chargement}>
        <div className="k-admin-panel-head">
          <h2><TrendingUp size={18} aria-hidden="true" /> Évolution des revenus</h2>
          {chargement && <span role="status">Actualisation…</span>}
        </div>
        <div className="k-revenue-legend" aria-hidden="true">
          <span className="locations">Locations (6 %)</span><span className="premium">Premium</span><span className="total">Total</span>
        </div>
        <Evolution points={evolution} />
      </section>

      <section className="k-admin-panel k-revenue-panel" aria-busy={chargement}>
        <div className="k-admin-panel-head">
          <h2>Historique des transactions</h2>
          {transactions && <span>{transactions.total} transaction(s)</span>}
        </div>
        {chargement && !transactions ? <p role="status">Chargement des transactions…</p>
          : transactions?.data.length ? (
            <>
              <div className="k-revenue-table-wrap">
                <table className="k-revenue-table">
                  <thead><tr>
                    <th scope="col">Date</th><th scope="col">Type</th><th scope="col">Montant payé</th>
                    <th scope="col">Revenu plateforme</th><th scope="col">Statut</th><th scope="col">Référence</th>
                  </tr></thead>
                  <tbody>{transactions.data.map(transaction => {
                    const type = transaction.type_paiement === 'premium' ? 'premium' : 'location';
                    const reference = transaction.reference_transaction
                      || (transaction.reservation_id != null ? `RES-${transaction.reservation_id}`
                        : transaction.demande_premium_id != null ? `PREM-${transaction.demande_premium_id}` : `PAY-${transaction.id}`);
                    return (
                      <tr key={transaction.id}>
                        <td data-label="Date">{formatDate(transaction.date_paiement, dateHeure)}</td>
                        <td data-label="Type"><span className={`k-revenue-badge k-revenue-badge--${type}`}>
                          {type === 'premium' ? 'Premium' : 'Location'}
                        </span></td>
                        <td data-label="Montant payé">{argent.format(transaction.montant)}</td>
                        <td data-label="Revenu plateforme">{argent.format(transaction.revenu_plateforme)}</td>
                        <td data-label="Statut"><span className="k-admin-status" data-statut={transaction.statut}>
                          {transaction.statut === 'confirme' ? 'Confirmé' : transaction.statut}
                        </span></td>
                        <td data-label="Référence">{reference}</td>
                      </tr>
                    );
                  })}</tbody>
                </table>
              </div>
              <nav className="k-revenue-pagination" aria-label="Pagination des transactions">
                <span>Page {transactions.current_page} sur {transactions.last_page}</span>
                <div className="k-admin-actions">
                  <button className="k-admin-button" type="button" aria-label="Page précédente"
                    disabled={chargement || transactions.current_page <= 1} onClick={() => setPage(current => current - 1)}>
                    <ChevronLeft size={17} aria-hidden="true" /> Précédent
                  </button>
                  <button className="k-admin-button" type="button" aria-label="Page suivante"
                    disabled={chargement || transactions.current_page >= transactions.last_page} onClick={() => setPage(current => current + 1)}>
                    Suivant <ChevronRight size={17} aria-hidden="true" />
                  </button>
                </div>
              </nav>
            </>
          ) : !chargement && <p className="k-revenue-empty">Aucune transaction encaissée sur cette période.</p>}
      </section>
    </>
  );
}
