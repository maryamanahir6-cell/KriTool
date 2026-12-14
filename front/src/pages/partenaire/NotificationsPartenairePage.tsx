import { useEffect, useState } from 'react';
import { BellRing, CalendarDays, Check, Clock3, Filter, LayoutGrid } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import NotificationListItem from '../../components/notifications/NotificationListItem';
import {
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
import '../../shared/notifications/Notifications.css';
import './NotificationsPartenairePage.css';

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

export default function NotificationsPartenairePage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<NotificationPartenaire[] | null>(
    workspacePreview ? demoNotificationsPartenaire : null,
  );
  const [selection, setSelection] = useState(filtresDefaut);
  const [erreurChargement, setErreurChargement] = useState('');
  const [erreurAction, setErreurAction] = useState('');
  const [tentative, setTentative] = useState(0);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (workspacePreview) return;
    const controller = new AbortController();

    const charger = (signal?: AbortSignal) => {
      chargerNotificationsPartenaire(signal)
        .then(({ notifications: donnees }) => {
          if (!signal?.aborted) setNotifications(donnees);
        })
        .catch(cause => {
          if (!signal?.aborted) setErreurChargement(erreurDemande(cause));
        });
    };

    charger(controller.signal);
    const onSync = () => charger();
    window.addEventListener(PARTNER_NOTIFICATIONS_SYNC_EVENT, onSync);

    return () => {
      controller.abort();
      window.removeEventListener(PARTNER_NOTIFICATIONS_SYNC_EVENT, onSync);
    };
  }, [tentative]);

  async function marquerCommeLu(notification?: NotificationPartenaire) {
    if (enCours) return;
    setEnCours(true);
    setErreurAction('');

    try {
      if (!workspacePreview && !notification?.lu) {
        await marquerNotificationPartenaireLue(notification?.id);
        notifierMiseAJourNotificationsPartenaire();
      }

      setNotifications(actuelles => actuelles?.map(item =>
        !notification || item.id === notification.id ? { ...item, lu: true } : item,
      ) ?? null);

      if (notification) {
        navigate(routeNotificationPartenaire(notification));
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
  const nonLues = notifications?.filter(item => !item.lu).length ?? 0;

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
                  <NotificationListItem
                    key={item.id}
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
                ))}
              </div>
            </div>
          ) : (
            <div className="notifications-empty">
              <span className="notifications-empty__icon" aria-hidden="true"><BellRing size={24} /></span>
              <h2>{notifications.length ? 'Aucune notification pour ces filtres' : 'Aucune notification à afficher'}</h2>
            </div>
          )}
        </>
      )}
    </section>
  );
}
