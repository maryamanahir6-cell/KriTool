import { requetePartenaire } from '../annonces/annonces.api';

export const PARTNER_NOTIFICATIONS_API = '/partenaire/notifications';
export const PARTNER_NOTIFICATIONS_SYNC_EVENT = 'partner-notifications-updated';

export const evenementsPartenaire = {
  annonce: { titre: 'Nouvelle annonce', filtre: 'premium', categorie: 'announcement' },
  demande_reservation: { titre: 'Nouvelle demande', filtre: 'reservation', categorie: 'reservation' },
  reservation: { titre: 'Réservation confirmée', filtre: 'reservation', categorie: 'reservation' },
  annulation: { titre: 'Réservation annulée', filtre: 'reservation', categorie: 'reservation' },
  retour: { titre: 'Retour prévu', filtre: 'return', categorie: 'reservation' },
  caution: { titre: 'Mise à jour de la caution', filtre: 'payment', categorie: 'payment' },
  evaluation: { titre: 'Avis du client publié', filtre: 'review', categorie: 'comment' },
  reclamation: { titre: 'Nouvelle réclamation', filtre: 'review', categorie: 'comment' },
  compte: { titre: 'Mise à jour du compte', filtre: 'premium', categorie: 'comment' },
  paiement: { titre: 'Paiement reçu', filtre: 'payment', categorie: 'payment' },
  email_evaluation: { titre: 'E-mail d’évaluation envoyé', filtre: 'email', categorie: 'reservation' },
  email_confirmation: { titre: 'E-mail de confirmation envoyé', filtre: 'email', categorie: 'reservation' },
  premium: { titre: 'Mise à jour Premium', filtre: 'premium', categorie: 'announcement' },
  demande_recue: { titre: 'Nouvelle demande', filtre: 'reservation', categorie: 'reservation' },
  reservation_annulee: { titre: 'Réservation annulée', filtre: 'reservation', categorie: 'reservation' },
  retour_prevu: { titre: 'Retour prévu', filtre: 'return', categorie: 'reservation' },
  avis_client_publie: { titre: 'Avis du client publié', filtre: 'review', categorie: 'comment' },
  email_evaluation_envoye: { titre: 'E-mail d’évaluation envoyé', filtre: 'email', categorie: 'reservation' },
  email_confirmation_envoye: { titre: 'E-mail de confirmation envoyé', filtre: 'email', categorie: 'reservation' },
  paiement_en_ligne_recu: { titre: 'Paiement en ligne reçu', filtre: 'payment', categorie: 'payment' },
  premium_accepte: { titre: 'Demande Premium acceptée', filtre: 'premium', categorie: 'announcement' },
  premium_refuse: { titre: 'Demande Premium refusée', filtre: 'premium', categorie: 'announcement' },
  premium_expiration_proche: { titre: 'Premium bientôt expiré', filtre: 'premium', categorie: 'announcement' },
} as const;

export type TypeNotificationPartenaire = keyof typeof evenementsPartenaire;

export type NotificationPartenaire = {
  id: number | string;
  type: TypeNotificationPartenaire;
  message: string;
  lu: boolean | 0 | 1;
  created_at: string;
  reservation_id?: number | null;
  annonce_id?: number | null;
};

const dateDemo = (jours: number) => new Date(Date.now() - jours * 86_400_000).toISOString();

export const demoNotificationsPartenaire: NotificationPartenaire[] = [
  { id: 1, type: 'demande_recue', message: 'Une nouvelle demande concerne votre perceuse Bosch.', lu: false, created_at: dateDemo(0), reservation_id: 1042 },
  { id: 2, type: 'paiement_en_ligne_recu', message: 'Le paiement en ligne de la réservation RES-1043 est confirmé.', lu: false, created_at: dateDemo(2), reservation_id: 1043 },
  { id: 3, type: 'premium_expiration_proche', message: 'Le forfait Premium de votre annonce expire dans trois jours. Vous pouvez le prolonger depuis Mes annonces.', lu: false, created_at: dateDemo(4) },
  { id: 4, type: 'avis_client_publie', message: 'Le client a publié son évaluation pour la réservation RES-1040.', lu: true, created_at: dateDemo(10), reservation_id: 1040 },
  { id: 5, type: 'retour_prevu', message: 'Le retour de la scie circulaire est prévu aujourd’hui.', lu: false, created_at: dateDemo(0), reservation_id: 1043 },
  { id: 6, type: 'email_confirmation_envoye', message: 'L’e-mail de confirmation de la réservation RES-1040 a été envoyé.', lu: true, created_at: dateDemo(24), reservation_id: 1040 },
];

const formatDate = new Intl.DateTimeFormat('fr-MA', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Casablanca',
});

export function afficherDateNotification(valeur: string): string {
  const date = new Date(valeur);
  return Number.isNaN(date.getTime()) ? '' : formatDate.format(date);
}

export function routeNotificationPartenaire(notification: NotificationPartenaire): string {
  const categorie = evenementsPartenaire[notification.type]?.categorie;
  if (categorie === 'announcement') return '/partner/annonces';
  if (notification.reservation_id != null) {
    return `/partner/demandes/${encodeURIComponent(notification.reservation_id)}`;
  }
  return '/partner/notifications';
}

export function formaterNotificationPourPopover(notification: NotificationPartenaire) {
  const evenement = evenementsPartenaire[notification.type];
  return {
    id: notification.id,
    category: evenement.categorie,
    title: evenement.titre,
    message: notification.message,
    time: afficherDateNotification(notification.created_at),
    read: Boolean(notification.lu),
    href: routeNotificationPartenaire(notification),
    raw: notification,
  };
}

export async function chargerNotificationsPartenaire(signal?: AbortSignal) {
  const reponse = await requetePartenaire<{
    notifications?: { data?: NotificationPartenaire[] };
    non_lues?: number;
  }>(PARTNER_NOTIFICATIONS_API, { signal });

  const donnees = reponse?.notifications?.data;
  if (!Array.isArray(donnees)) {
    throw new Error('La réponse des notifications est invalide.');
  }

  const notifications = donnees.filter(
    (item): item is NotificationPartenaire =>
      item !== null && typeof item === 'object' && typeof item.type === 'string' && Object.hasOwn(evenementsPartenaire, item.type),
  );

  return {
    notifications,
    nonLues: typeof reponse?.non_lues === 'number'
      ? reponse.non_lues
      : notifications.filter((item) => !item.lu).length,
  };
}

export async function marquerNotificationPartenaireLue(id?: number | string) {
  const suffixe = id !== undefined ? `/${encodeURIComponent(id)}/lire` : '/lire-toutes';
  await requetePartenaire(PARTNER_NOTIFICATIONS_API + suffixe, { method: 'PATCH' });
}

export function notifierMiseAJourNotificationsPartenaire() {
  window.dispatchEvent(new CustomEvent(PARTNER_NOTIFICATIONS_SYNC_EVENT));
}
