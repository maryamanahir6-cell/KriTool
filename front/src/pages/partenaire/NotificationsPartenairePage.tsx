import { useEffect, useState } from 'react';
import { BellRing, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import NotificationListItem from '../../components/notifications/NotificationListItem';
import { requetePartenaire } from '../../features/annonces/annonces.api';
import { erreurDemande, EtatChargement } from '../../features/reservations/InterfaceDemandes';
import { workspacePreview } from '../../features/workspace/demoConfig';
import '../client/Notifications.css';

const evenements = {
  demande_recue: { titre: 'Nouvelle demande', categorie: 'reservation' },
  reservation_annulee: { titre: 'Réservation annulée', categorie: 'reservation' },
  retour_prevu: { titre: 'Retour prévu', categorie: 'reservation' },
  avis_client_publie: { titre: 'Avis du client publié', categorie: 'comment' },
  email_evaluation_envoye: { titre: 'E-mail d’évaluation envoyé', categorie: 'reservation' },
  email_confirmation_envoye: { titre: 'E-mail de confirmation envoyé', categorie: 'reservation' },
  paiement_en_ligne_recu: { titre: 'Paiement en ligne reçu', categorie: 'reservation' },
  premium_accepte: { titre: 'Demande Premium acceptée', categorie: 'announcement' },
  premium_refuse: { titre: 'Demande Premium refusée', categorie: 'announcement' },
  premium_expiration_proche: { titre: 'Premium bientôt expiré', categorie: 'announcement' },
} as const;

type Notification = {
  id: number | string;
  type: keyof typeof evenements;
  message: string;
  lu: boolean | 0 | 1;
  created_at: string;
  reservation_id?: number | null;
  annonce_id?: number | null;
};

const demo: Notification[] = [
  { id: 1, type: 'demande_recue', message: 'Une nouvelle demande concerne votre perceuse Bosch.', lu: false, created_at: '2026-12-08T11:30:00+01:00', reservation_id: 1042 },
  { id: 2, type: 'paiement_en_ligne_recu', message: 'Le paiement en ligne de la réservation RES-1043 est confirmé.', lu: false, created_at: '2026-12-08T10:15:00+01:00', reservation_id: 1043 },
  { id: 3, type: 'premium_expiration_proche', message: 'Le forfait Premium de votre annonce expire dans trois jours. Vous pouvez le prolonger depuis Mes annonces.', lu: false, created_at: '2026-12-08T09:00:00+01:00' },
  { id: 4, type: 'avis_client_publie', message: 'Le client a publié son évaluation pour la réservation RES-1040.', lu: true, created_at: '2026-12-07T16:45:00+01:00', reservation_id: 1040 },
];

const filtres = [
  { id: 'all', label: 'Toutes' },
  { id: 'unread', label: 'Non lues' },
  { id: 'reservation', label: 'Réservations' },
  { id: 'announcement', label: 'Premium' },
  { id: 'comment', label: 'Évaluations' },
] as const;

type Filtre = (typeof filtres)[number]['id'];

const api = '/partenaire/notifications';
const formatDate = new Intl.DateTimeFormat('fr-MA', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Casablanca',
});

function afficherDate(valeur: string) {
  const date = new Date(valeur);
  return Number.isNaN(date.getTime()) ? '' : formatDate.format(date);
}

function correspond(notification: Notification, filtre: Filtre) {
  if (filtre === 'all') return true;
  if (filtre === 'unread') return !notification.lu;
  return evenements[notification.type].categorie === filtre;
}

export default function NotificationsPartenairePage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[] | null>(
    workspacePreview ? demo : null,
  );
  const [filtre, setFiltre] = useState<Filtre>('all');
  const [erreurChargement, setErreurChargement] = useState('');
  const [erreurAction, setErreurAction] = useState('');
  const [tentative, setTentative] = useState(0);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (workspacePreview) return;
    const controller = new AbortController();

    requetePartenaire<{ data: Notification[] }>(api, { signal: controller.signal })
      .then(reponse => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(reponse?.data)) {
          throw new Error('La réponse des notifications est invalide.');
        }
        setNotifications(reponse.data.filter(item => Object.hasOwn(evenements, item.type)));
      })
      .catch(cause => {
        if (!controller.signal.aborted) setErreurChargement(erreurDemande(cause));
      });

    return () => controller.abort();
  }, [tentative]);

  async function marquerCommeLu(notification?: Notification) {
    if (enCours) return;
    setEnCours(true);
    setErreurAction('');

    try {
      if (!workspacePreview && !notification?.lu) {
        const suffixe = notification
          ? `/${encodeURIComponent(notification.id)}/lue`
          : '/toutes-lues';
        await requetePartenaire(api + suffixe, { method: 'PATCH' });
      }

      setNotifications(actuelles => actuelles?.map(item =>
        !notification || item.id === notification.id ? { ...item, lu: true } : item,
      ) ?? null);

      if (notification) {
        const categorie = evenements[notification.type].categorie;
        if (categorie === 'announcement') navigate('/partner/annonces');
        else if (notification.reservation_id != null) {
          navigate(`/partner/demandes/${encodeURIComponent(notification.reservation_id)}`);
        }
      }
    } catch (cause) {
      setErreurAction(erreurDemande(cause));
    } finally {
      setEnCours(false);
    }
  }

  const visibles = notifications?.filter(item => correspond(item, filtre)) ?? [];
  const nonLues = notifications?.filter(item => !item.lu).length ?? 0;

  return (
    <section className="notifications-page" aria-labelledby="notifications-partenaire">
      <header className="notifications-page__header">
        <div>
          <h1 id="notifications-partenaire">Notifications</h1>
          {notifications && <p aria-live="polite">{nonLues} non {nonLues === 1 ? 'lue' : 'lues'}</p>}
        </div>
        <button
          type="button"
          className="notifications-page__mark-read"
          disabled={enCours || nonLues === 0}
          onClick={() => void marquerCommeLu()}
        >
          <CheckCheck size={17} aria-hidden="true" />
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
          <nav className="notifications-filters" aria-label="Filtrer les notifications">
            {filtres.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={filtre === id}
                className={`notifications-filter${filtre === id ? ' notifications-filter--active' : ''}`}
                onClick={() => setFiltre(id)}
              >
                {label}
                <span>{notifications.filter(item => correspond(item, id)).length}</span>
              </button>
            ))}
          </nav>

          {visibles.length ? (
            <div className="notifications-feed__group" aria-busy={enCours}>
              <div className="notifications-feed__items">
                {visibles.map(item => (
                  <NotificationListItem
                    key={item.id}
                    notification={{
                      id: item.id,
                      category: evenements[item.type].categorie,
                      title: evenements[item.type].titre,
                      message: item.message,
                      time: afficherDate(item.created_at),
                      read: Boolean(item.lu),
                    }}
                    onSelect={() => void marquerCommeLu(item)}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="notifications-empty">
              <span className="notifications-empty__icon" aria-hidden="true"><BellRing size={24} /></span>
              <h2>{filtre === 'unread' ? 'Aucune notification non lue' : 'Aucune notification à afficher'}</h2>
            </div>
          )}
        </>
      )}
    </section>
  );
}
