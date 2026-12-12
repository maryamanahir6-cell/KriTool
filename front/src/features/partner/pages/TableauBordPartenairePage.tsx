import { useEffect, useState } from 'react';
import { CalendarDays, ClipboardList, Package, RefreshCw, Trophy, CheckCircle2, TrendingUp } from 'lucide-react';
import { chargerTableau, type Activite, type Periode } from '../api/tableauBord.api';
import '../../../shared/ui/AdminDashboard.css';
import '../../../shared/ui/RevenueDashboard.css';

const couleurs = ['#6b3db5', '#c45619', '#2867a9'];
function dateLocale() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Casablanca' }).format(new Date());
}

function Graphique({ activite }: { activite: Activite }) {
  const { jours, series, classement } = activite;
  if (!series.length || !jours.length) return <p className="k-revenue-empty">Aucune location terminée sur cette période.</p>;
  const maximum = series.reduce((m, s) => s.valeurs.reduce((v, n) => Math.max(v, n), m), 1);
  const pas = Math.ceil(maximum / 4);
  const plafond = Math.ceil(maximum / pas) * pas;
  const x = (i: number) => jours.length === 1 ? 414 : 44 + 740 * i / (jours.length - 1);
  const y = (n: number) => 170 - 150 * n / plafond;
  return <>
    <div className="k-admin-actions" aria-label="Légende">
      {series.map((s, i) => <span key={s.annonce_id} style={{ color: couleurs[i] }}>● {classement[i].nom}</span>)}
    </div>
    <div className="k-revenue-chart-scroll">
      <svg className="k-revenue-chart" viewBox="0 0 820 208" role="img" aria-label="Locations terminées par annonce et par jour">
        {Array.from({ length: plafond / pas + 1 }, (_, i) => i * pas).map(n =>
          <g className="k-revenue-grid" key={n}><line x1="44" x2="784" y1={y(n)} y2={y(n)} />
            <text x="34" y={y(n) + 4} textAnchor="end">{n}</text></g>)}
        {series.map((s, i) => <g key={s.annonce_id} stroke={couleurs[i]}>
          <polyline fill="none" strokeWidth="2.5" points={s.valeurs.map((n, j) => x(j) + ',' + y(n)).join(' ')} />
          {jours.length <= 31 && s.valeurs.map((n, j) => <circle key={jours[j]} cx={x(j)} cy={y(n)}
            r={4 + i} fill="white" strokeWidth="2" fillOpacity={series.length > 1 ? 0 : 1}>
            <title>{classement[i].nom} · {jours[j]} · {n} location(s)</title></circle>)}
        </g>)}
        {jours.map((d, i) => (i === jours.length - 1 || (i % Math.ceil(jours.length / 7) === 0 &&
          (jours.length - 1 - i >= Math.ceil(jours.length / 14)))) &&
          <text key={d} className="k-revenue-date-label" x={x(i)} y="193" textAnchor="middle">{d.slice(8)}/{d.slice(5, 7)}</text>)}
      </svg>
    </div>
    <details><summary>Consulter les valeurs par jour</summary><div className="k-revenue-table-wrap"><table className="k-revenue-table">
      <thead><tr><th>Jour</th>{series.map((s, i) => <th key={s.annonce_id}>{classement[i].nom}</th>)}</tr></thead>
      <tbody>{jours.map((d, j) => <tr key={d}><td data-label="Jour">{d.split('-').reverse().join('/')}</td>
        {series.map((s, i) => <td key={s.annonce_id} data-label={classement[i].nom}>{s.valeurs[j]}</td>)}</tr>)}</tbody>
    </table></div></details>
  </>;
}

export default function TableauBordPartenairePage() {
  const [mode, setMode] = useState<Periode['filtre']>('aujourd_hui');
  const [debut, setDebut] = useState(dateLocale);
  const [fin, setFin] = useState(dateLocale);
  const [periode, appliquer] = useState<Periode>({ filtre: 'aujourd_hui' });
  const [resultat, setResultat] = useState<Awaited<ReturnType<typeof chargerTableau>>>();
  const [erreur, setErreur] = useState(false);
  const invalide = mode === 'personnalise' && (!debut || !fin || fin < debut);

  function charger(p: Periode) {
    setResultat(undefined);
    setErreur(false);
    appliquer({ ...p });
  }

  useEffect(() => {
    const controle = new AbortController();
    chargerTableau(periode, controle.signal).then(data => {
      if (!controle.signal.aborted) setResultat(data);
    }).catch(() => { if (!controle.signal.aborted) setErreur(true); });
    return () => controle.abort();
  }, [periode]);

  const stats = resultat?.statistiques;
  const premier = resultat?.activite.classement[0];
  const cartes = [
    { titre: 'Annonces actives', valeur: stats?.annonces_actives, note: 'Actuellement en ligne', ton: 'locations', Icon: Package },
    { titre: 'Demandes en attente', valeur: stats?.demandes_en_attente, note: 'À traiter', ton: 'commissions', Icon: ClipboardList },
    { titre: 'Locations terminées', valeur: stats?.locations_terminees, note: 'Sur la période', ton: 'premium', Icon: CheckCircle2 },
    { titre: 'Équipement le plus loué', valeur: premier?.nom ?? (resultat ? 'Aucun' : undefined),
      note: premier ? premier.locations_terminees + ' location(s)' : 'Sur la période', ton: 'total', Icon: Trophy },
  ];

  return <div className="k-admin k-admin-main" style={{ minHeight: 'auto' }}>
    <header className="k-admin-heading"><h1>Tableau de bord partenaire</h1><p>Suivez les locations de vos équipements.</p></header>
    <form className="k-revenue-filters" onSubmit={e => {
      e.preventDefault();
      if (!invalide) charger(mode === 'aujourd_hui' ? { filtre: mode } : { filtre: mode, date_debut: debut, date_fin: fin });
    }}>
      <div className="k-revenue-presets">
        {(['aujourd_hui', 'personnalise'] as const).map(m => <button key={m} type="button" className="k-admin-button"
          aria-pressed={mode === m} onClick={() => setMode(m)}><CalendarDays size={16} />{m === 'aujourd_hui' ? 'Aujourd’hui' : 'Personnalisée'}</button>)}
      </div>
      <div className="k-revenue-date-fields">
        <label>Du <input type="date" disabled={mode === 'aujourd_hui'} value={mode === 'aujourd_hui' ? dateLocale() : debut} required onChange={e => setDebut(e.target.value)} /></label>
        <label>Au <input type="date" disabled={mode === 'aujourd_hui'} value={mode === 'aujourd_hui' ? dateLocale() : fin} min={debut} required onChange={e => setFin(e.target.value)} /></label>
        <button className="k-admin-button k-admin-primary" disabled={invalide}><RefreshCw size={16} />Appliquer</button>
      </div>
    </form>
    {invalide && <p role="alert">Choisissez une date de fin égale ou postérieure à la date de début.</p>}
    <section className="k-revenue-stats" aria-label="Indicateurs partenaire">{cartes.map(({ titre, valeur, note, ton, Icon }) =>
      <article key={titre} className={'k-revenue-stat k-revenue-stat--' + ton}><span className="k-revenue-stat-icon"><Icon size={20} /></span>
        <div><span>{titre}</span><strong>{valeur ?? '—'}</strong><small>{note}</small></div></article>)}</section>
    {erreur ? <section className="k-admin-panel"><p role="alert">Impossible de charger les statistiques pour le moment.</p>
      <button className="k-admin-button" onClick={() => charger(periode)}>Réessayer</button></section>
      : !resultat ? <p role="status">Chargement du tableau de bord…</p> : <>
      <section className="k-admin-panel k-revenue-panel"><div className="k-admin-panel-head"><h2><TrendingUp size={20} />Évolution des annonces les plus louées</h2></div>
        <Graphique activite={resultat.activite} /></section>
      <section className="k-admin-panel"><h2>Classement des annonces</h2>
        {resultat.activite.classement.length ? <div className="k-revenue-table-wrap"><table className="k-revenue-table">
          <thead><tr><th>Rang</th><th>Équipement</th><th>Locations terminées</th></tr></thead>
          <tbody>{resultat.activite.classement.map((a, i) => <tr key={a.annonce_id}><td data-label="Rang">{i + 1}</td>
            <td data-label="Équipement">{a.nom}</td><td data-label="Locations terminées">{a.locations_terminees}</td></tr>)}</tbody>
        </table></div> : <p>Aucune annonce louée sur cette période.</p>}
      </section></>}
  </div>;
}
