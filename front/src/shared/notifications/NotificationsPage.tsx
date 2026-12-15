import { useEffect, useState } from 'react';
import { BellRing, CalendarDays, Check, Clock3, Filter, LayoutGrid } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import NotificationListItem from './NotificationListItem';
import {
  CLIENT_NOTIFICATIONS_SYNC_EVENT,
  PARTNER_NOTIFICATIONS_SYNC_EVENT,
  afficherDateNotification,
  chargerNotificationsPartenaire,
  demoNotificationsPartenaire,
  evenementsPartenaire,
  marquerNotificationPartenaireLue,
  notifierMiseAJourNotificationsPartenaire,
  routeNotificationPartenaire,
  type NotificationPartenaire,
} from '../../features/notifications/partenaireNotifications';
import { erreurDemande, EtatChargement } from '../../features/reservations/InterfaceDemandes';
import { workspacePreview } from '../../features/workspace/demoConfig';
import { markAllNotificationsRead, markNotificationRead } from '../../features/client/api/clientApi';
import { mockDashboard } from '../../features/client/demo/mockDashboard';
import './Notifications.css';
import '../../features/partner/pages/NotificationsPartenairePage.css';

const filtres = [
  { cle: 'categorie', label: 'Catégorie', options: [
    { valeur: 'all', label: 'Toutes' },
    { valeur: 'reservation', label: 'Réservations' },
    { valeur: 'return', label: 'Retours' },
    { valeur: 'review', label: 'Évaluations' },
    { valeur: 'email', label: 'E-mails' },
    { valeur: 'payment', label: 'Paiements' },
    { valeur: 'premium', label: 'Premium' },
  ] },
  { cle: 'lecture', label: 'État de lecture', options: [
    { valeur: 'all', label: 'Toutes' },
    { valeur: 'unread', label: 'Non lues' },
    { valeur: 'read', label: 'Lues' },
  ] },
  { cle: 'periode', label: 'Période', options: [
    { valeur: 'all', label: 'Toutes les dates' },
    { valeur: '1', label: 'Aujourd’hui' },
    { valeur: '7', label: '7 derniers jours' },
    { valeur: '30', label: '30 derniers jours' },
  ] },
] as const;

const typesDemoClient = { announcement: 'annonce', comment: 'evaluation', reservation: 'reservation' } as const;
const demoNotificationsClient: NotificationPartenaire[] = mockDashboard.notifications.items.map(item => ({
  id: item.id,
  type: typesDemoClient[item.category as keyof typeof typesDemoClient] ?? 'reservation',
  message: item.message,
  lu: item.read,
  created_at: new Date(Date.now() - (item.period === 'Hier' ? 86400000 : 0)).toISOString(),
}));

const filtresDefaut = { categorie: 'all', lecture: 'all', periode: 'all' };

const formatJour = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'Africa/Casablanca',
});

function jourCivil(date: Date) {
  return Number.isNaN(date.getTime())
    ? NaN
    : Date.parse(formatJour.format(date)) / 86_400_000;
}

export default function NotificationsPage({ client = false }: { client?: boolean }) {
  const navigate = useNavigate();
  const evenementSync = client ? CLIENT_NOTIFICATIONS_SYNC_EVENT : PARTNER_NOTIFICATIONS_SYNC_EVENT;
  const [notifications, setNotifications] = useState<NotificationPartenaire[] | null>(
    workspacePreview ? (client ? demoNotificationsClient : demoNotificationsPartenaire) : null,
  );
  const [selection, setSelection] = useState(filtresDefaut);
  const [erreurChargement, setErreurChargement] = useState('');
  const [erreurAction, setErreurAction] = useState('');
  const [tentative, setTentative] = useState(0);
  const [enCours, setEnCours] = useState(false);
  const [totalNonLues, setTotalNonLues] = useState(0);
  const [page, setPage] = useState(1);
  const [dernierePage, setDernierePage] = useState(1);

  useEffect(() => {
    if (workspacePreview) return;
    const controller = new AbortController();

    const charger = (signal?: AbortSignal) => {
      chargerNotificationsPartenaire(signal, client, page)
        .then(({ notifications: donnees, nonLues, dernierePage }) => {
          if (signal?.aborted) return;
          setNotifications(donnees);
          setTotalNonLues(nonLues);
          setDernierePage(dernierePage);
        })
        .catch(cause => {
          if (!signal?.aborted) setErreurChargement(erreurDemande(cause));
        });
    };

    charger(controller.signal);
    const onSync = () => charger(controller.signal);
    window.addEventListener(evenementSync, onSync);

    return () => {
      controller.abort();
      window.removeEventListener(evenementSync, onSync);
    };
  }, [tentative, client, evenementSync, page]);

  async function marquerCommeLu(notification?: NotificationPartenaire, ouvrir = true) {
    if (enCours) return;
    setEnCours(true);
    setErreurAction('');

    try {
      if (!workspacePreview && !notification?.lu) {
        if (client) {
          if (notification) await markNotificationRead(notification.id);
          else await markAllNotificationsRead();
          window.dispatchEvent(new Event(evenementSync));
        } else {
          await marquerNotificationPartenaireLue(notification?.id);
          notifierMiseAJourNotificationsPartenaire();
        }
      }

      setNotifications(actuelles => actuelles?.map(item =>
        !notification || item.id === notification.id ? { ...item, lu: true } : item,
      ) ?? null);

      if (notification && ouvrir) {
        const destinationDemo = workspacePreview && client
          ? mockDashboard.notifications.items.find(item => item.id === notification.id)?.href
          : undefined;
        navigate(destinationDemo ?? routeNotificationPartenaire(notification, client));
      }
    } catch (cause) {
      setErreurAction(erreurDemande(cause));
    } finally {
      setEnCours(false);
    }
  }

  const aujourdHui = jourCivil(new Date());
  const visibles = notifications?.filter(item => {
    const categorieOK = selection.categorie === 'all'
      || evenementsPartenaire[item.type].filtre === selection.categorie;
    const lectureOK = selection.lecture === 'all'
      || Boolean(item.lu) === (selection.lecture === 'read');

    if (selection.periode === 'all') return categorieOK && lectureOK;

    const age = aujourdHui - jourCivil(new Date(item.created_at));
    return categorieOK && lectureOK && age >= 0 && age < Number(selection.periode);
  }) ?? [];
  const nonLues = workspacePreview ? notifications?.filter(item => !item.lu).length ?? 0 : totalNonLues;

  return (
    <section className="notifications-page notifications-page--partner" aria-labelledby="notifications-partenaire">
      <header className="notifications-hero">
        <span className="notifications-hero__art" aria-hidden="true">
          <BellRing size={46} strokeWidth={1.8} />
        </span>
        <div className="notifications-hero__copy">
          <h1 id="notifications-partenaire">Notifications</h1>
          <p>Restez informé de toutes les activités importantes</p>
        </div>
        <button
          type="button"
          className="notifications-hero__mark-read"
          disabled={enCours || nonLues === 0}
          onClick={() => void marquerCommeLu()}
        >
          <Check size={17} aria-hidden="true" />
          Tout marquer comme lu
        </button>
      </header>

      {erreurAction && <p className="ws-error" role="alert">{erreurAction}</p>}

      {notifications === null ? (
        <EtatChargement erreur={erreurChargement} reessayer={() => {
          setErreurChargement('');
          setTentative(valeur => valeur + 1);
        }} />
      ) : (
        <>
          <section className="notifications-toolbar" aria-labelledby="filtres-notifications">
            <h2 id="filtres-notifications">
              <Filter size={19} aria-hidden="true" />
              Filtrer les notifications
            </h2>
            <div className="notifications-toolbar__controls">
              {filtres.map(({ cle, label, options }) => {
                const Icon = cle === 'categorie' ? LayoutGrid : cle === 'periode' ? CalendarDays : Clock3;
                return (
                  <label className="notifications-toolbar__control" key={cle}>
                    <Icon size={16} aria-hidden="true" />
                  <select
                    aria-label={label}
                    value={selection[cle]}
                    onChange={event => {
                      const valeur = event.target.value;
                      setSelection(actuelle => ({ ...actuelle, [cle]: valeur }));
                    }}
                  >
                    {options.map(({ valeur, label }) => (
                      <option key={valeur} value={valeur}>{label}</option>
                    ))}
                  </select>
                    <span className="notifications-toolbar__chevron" aria-hidden="true" />
                  </label>
                );
              })}
              {Object.values(selection).some(valeur => valeur !== 'all') && (
                <button
                  type="button"
                  className="notifications-toolbar__reset"
                  onClick={() => setSelection(filtresDefaut)}
                >
                  Réinitialiser
                </button>
              )}
            </div>
          </section>

          {visibles.length ? (
            <div className="notifications-feed__group" aria-busy={enCours}>
              <div className="notifications-feed__items">
                {visibles.map(item => (
                  <div key={item.id} className="notifications-feed__entry">
                  <NotificationListItem
                    notification={{
                      id: item.id,
                      category: evenementsPartenaire[item.type].categorie,
                      title: evenementsPartenaire[item.type].titre,
                      message: item.message,
                      time: afficherDateNotification(item.created_at),
                      read: Boolean(item.lu),
                    }}
                    showArrow
                    onSelect={() => void marquerCommeLu(item)}
                  />
                  {!item.lu && <button className="ws-btn" type="button" disabled={enCours}
                    onClick={() => void marquerCommeLu(item, false)}>Marquer comme lue</button>}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="notifications-empty">
              <span className="notifications-empty__icon" aria-hidden="true"><BellRing size={24} /></span>
              <h2>{notifications.length ? 'Aucune notification pour ces filtres' : 'Aucune notification à afficher'}</h2>
            </div>
          )}
          {dernierePage > 1 && (
            <nav className="notifications-toolbar__controls" aria-label="Pages de notifications">
              <button className="ws-btn" disabled={page === 1} onClick={() => setPage(page - 1)}>Précédente</button>
              <span>{page} / {dernierePage}</span>
              <button className="ws-btn" disabled={page >= dernierePage} onClick={() => setPage(page + 1)}>Suivante</button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
