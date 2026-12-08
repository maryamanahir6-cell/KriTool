import { useEffect, useState } from 'react';
import { BellRing, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import NotificationListItem from '../../components/notifications/NotificationListItem';
import { requetePartenaire } from '../../features/annonces/annonces.api';
import { erreurDemande, EtatChargement } from '../../features/reservations/InterfaceDemandes';
import { workspacePreview } from '../../features/workspace/demoConfig';
import '../client/Notifications.css';

const evenements = {
  annonce: { titre: 'Nouvelle annonce', filtre: 'premium', categorie: 'announcement' },
  demande_reservation: { titre: 'Nouvelle demande', filtre: 'reservation', categorie: 'reservation' },
  reservation: { titre: 'Réservation confirmée', filtre: 'reservation', categorie: 'reservation' },
  annulation: { titre: 'Réservation annulée', filtre: 'reservation', categorie: 'reservation' },
  retour: { titre: 'Retour prévu', filtre: 'return', categorie: 'reservation' },
  caution: { titre: 'Mise à jour de la caution', filtre: 'payment', categorie: 'reservation' },
  evaluation: { titre: 'Avis du client publié', filtre: 'review', categorie: 'comment' },
  reclamation: { titre: 'Nouvelle réclamation', filtre: 'review', categorie: 'comment' },
  compte: { titre: 'Mise à jour du compte', filtre: 'premium', categorie: 'comment' },
  paiement: { titre: 'Paiement reçu', filtre: 'payment', categorie: 'reservation' },
  email_evaluation: { titre: 'E-mail d’évaluation envoyé', filtre: 'email', categorie: 'reservation' },
  email_confirmation: { titre: 'E-mail de confirmation envoyé', filtre: 'email', categorie: 'reservation' },
  premium: { titre: 'Mise à jour Premium', filtre: 'premium', categorie: 'announcement' },
  demande_recue: { titre: 'Nouvelle demande', filtre: 'reservation', categorie: 'reservation' },
  reservation_annulee: { titre: 'Réservation annulée', filtre: 'reservation', categorie: 'reservation' },
  retour_prevu: { titre: 'Retour prévu', filtre: 'return', categorie: 'reservation' },
  avis_client_publie: { titre: 'Avis du client publié', filtre: 'review', categorie: 'comment' },
  email_evaluation_envoye: { titre: 'E-mail d’évaluation envoyé', filtre: 'email', categorie: 'reservation' },
  email_confirmation_envoye: { titre: 'E-mail de confirmation envoyé', filtre: 'email', categorie: 'reservation' },
  paiement_en_ligne_recu: { titre: 'Paiement en ligne reçu', filtre: 'payment', categorie: 'reservation' },
  premium_accepte: { titre: 'Demande Premium acceptée', filtre: 'premium', categorie: 'announcement' },
  premium_refuse: { titre: 'Demande Premium refusée', filtre: 'premium', categorie: 'announcement' },
  premium_expiration_proche: { titre: 'Premium bientôt expiré', filtre: 'premium', categorie: 'announcement' },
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

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return valeur !== null && typeof valeur === 'object' && !Array.isArray(valeur);
}

function lireNotifications(reponse: unknown): Notification[] {
  const enveloppe = estObjet(reponse) ? reponse.data ?? reponse : reponse;
  const lignes = estObjet(enveloppe)
    ? enveloppe.notifications ?? enveloppe.items ?? enveloppe.data
    : enveloppe;

  if (!Array.isArray(lignes)) {
    throw new Error('L’API des notifications doit renvoyer une liste JSON.');
  }

  return lignes.flatMap(ligne => {
    if (!estObjet(ligne)) return [];
    const { id, type, message, created_at, reservation_id, annonce_id } = ligne;
    if (
      (typeof id !== 'number' && typeof id !== 'string')
      || typeof type !== 'string' || !Object.hasOwn(evenements, type)
      || typeof message !== 'string'
    ) return [];

    const lu = ligne.lu ?? ligne.read;
    return [{
      id,
      type: type as Notification['type'],
      message,
      lu: lu === true || lu === 1 || lu === '1',
      created_at: typeof created_at === 'string' ? created_at : '',
      reservation_id: typeof reservation_id === 'number' ? reservation_id : null,
      annonce_id: typeof annonce_id === 'number' ? annonce_id : null,
    }];
  });
}

const dateDemo = (jours: number) => new Date(Date.now() - jours * 86_400_000).toISOString();

const demo: Notification[] = [
  { id: 1, type: 'demande_recue', message: 'Une nouvelle demande concerne votre perceuse Bosch.', lu: false, created_at: dateDemo(0), reservation_id: 1042 },
  { id: 2, type: 'paiement_en_ligne_recu', message: 'Le paiement en ligne de la réservation RES-1043 est confirmé.', lu: false, created_at: dateDemo(2), reservation_id: 1043 },
  { id: 3, type: 'premium_expiration_proche', message: 'Le forfait Premium de votre annonce expire dans trois jours. Vous pouvez le prolonger depuis Mes annonces.', lu: false, created_at: dateDemo(4) },
  { id: 4, type: 'avis_client_publie', message: 'Le client a publié son évaluation pour la réservation RES-1040.', lu: true, created_at: dateDemo(10), reservation_id: 1040 },
  { id: 5, type: 'retour_prevu', message: 'Le retour de la scie circulaire est prévu aujourd’hui.', lu: false, created_at: dateDemo(0), reservation_id: 1043 },
  { id: 6, type: 'email_confirmation_envoye', message: 'L’e-mail de confirmation de la réservation RES-1040 a été envoyé.', lu: true, created_at: dateDemo(24), reservation_id: 1040 },
];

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

const api = '/partenaire/notifications';
const formatDate = new Intl.DateTimeFormat('fr-MA', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Casablanca',
});

function afficherDate(valeur: string) {
  const date = new Date(valeur);
  return Number.isNaN(date.getTime()) ? '' : formatDate.format(date);
}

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
  const [notifications, setNotifications] = useState<Notification[] | null>(
    workspacePreview ? demo : null,
  );
  const [selection, setSelection] = useState(filtresDefaut);
  const [erreurChargement, setErreurChargement] = useState('');
  const [erreurAction, setErreurAction] = useState('');
  const [tentative, setTentative] = useState(0);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (workspacePreview) return;
    const controller = new AbortController();

    requetePartenaire<{ notifications?: { data?: Notification[] } }>(api, { signal: controller.signal })
      .then(reponse => {
        if (controller.signal.aborted) return;
        const donnees = reponse?.notifications?.data;
        if (!Array.isArray(donnees)) {
          throw new Error('La réponse des notifications est invalide.');
        }
        setNotifications(donnees.filter(item => Object.hasOwn(evenements, item.type)));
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
          ? `/${encodeURIComponent(notification.id)}/lire`
          : '/lire-toutes';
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

  const aujourdHui = jourCivil(new Date());
  const visibles = notifications?.filter(item => {
    const categorieOK = selection.categorie === 'all'
      || evenements[item.type].filtre === selection.categorie;
    const lectureOK = selection.lecture === 'all'
      || Boolean(item.lu) === (selection.lecture === 'read');

    if (selection.periode === 'all') return categorieOK && lectureOK;

    const age = aujourdHui - jourCivil(new Date(item.created_at));
    return categorieOK && lectureOK && age >= 0 && age < Number(selection.periode);
  }) ?? [];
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
          <section className="ws-panel" aria-labelledby="filtres-notifications">
            <header className="ws-panel-heading">
              <h2 id="filtres-notifications">Filtrer les notifications</h2>
            </header>
            <div className="ws-form">
              {filtres.map(({ cle, label, options }) => (
                <label key={cle}>
                  {label}
                  <select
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
                </label>
              ))}
              <div className="ws-actions">
                <button
                  type="button"
                  className="ws-btn"
                  disabled={Object.values(selection).every(valeur => valeur === 'all')}
                  onClick={() => setSelection(filtresDefaut)}
                >
                  Réinitialiser les filtres
                </button>
              </div>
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
              <h2>{notifications.length ? 'Aucune notification pour ces filtres' : 'Aucune notification à afficher'}</h2>
            </div>
          )}
        </>
      )}
    </section>
  );
}
