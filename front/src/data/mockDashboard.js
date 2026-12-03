function dateInDays(daysFromNow) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formattedDateInDays(daysFromNow) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
  });
}

export const mockDashboard = {
  user: {
    firstName: "Yasmine",
    initials: "YM",
  },
  notifications: {
    unreadCount: 1,
  },
  stats: [
    {
      id: "reservations",
      title: "Réservations",
      value: 14,
      subtitle: "+2 cette semaine",
    },
    {
      id: "pending",
      title: "En attente",
      value: 2,
      subtitle: "Demandes",
    },
    {
      id: "active",
      title: "En cours",
      value: 1,
      subtitle: "Aujourd’hui",
    },
    {
      id: "completed",
      title: "Terminées",
      value: 11,
      subtitle: "Projets",
    },
  ],
  progress: {
    percent: 69,
    completed: 24,
    active: 7,
    pending: 4,
  },
  activeRentals: [
    {
      id: "rent-1",
      toolName: "Perceuse à percussion Bosch GSB",
      ownerName: "Karim Atelier",
      returnDate: dateInDays(1),
      returnTime: "18:00",
      returnLabel: "Retour demain à 18h00",
      dailyPrice: "90 MAD/j",
      urgent: true,
    },
    {
      id: "rent-2",
      toolName: "Tondeuse électrique 1800W",
      ownerName: "Youssef Jardinage",
      returnDate: dateInDays(4),
      returnLabel: `Retour le ${formattedDateInDays(4)}`,
      dailyPrice: "130 MAD/j",
      urgent: false,
    },
  ],
  chatContacts: [
    {
      id: "chat-1",
      name: "Karim Atelier",
      subject: "Perceuse Bosch GSB",
      unread: 2,
    },
    {
      id: "chat-2",
      name: "Youssef Jardinage",
      subject: "Tondeuse électrique 1800W",
      unread: 0,
    },
    {
      id: "chat-3",
      name: "Nadia Brico",
      subject: "Échelle télescopique 3,8m",
      unread: 1,
    },
    {
      id: "chat-4",
      name: "Atelier Bennani",
      subject: "Compresseur 50L",
      unread: 0,
    },
    {
      id: "chat-5",
      name: "Salma Berrada",
      subject: "Nettoyeur haute pression",
      unread: 0,
    },
  ],
  monthlyRentals: [
    { month: "Jan", reservations: 180, rentals: 490 },
    { month: "Fév", reservations: 210, rentals: 170 },
    { month: "Mar", reservations: 160, rentals: 180 },
    { month: "Avr", reservations: 350, rentals: 270 },
    { month: "Mai", reservations: 360, rentals: 210 },
    { month: "Jun", reservations: 470, rentals: 230 },
    { month: "Jul", reservations: 380, rentals: 250 },
    { month: "Aoû", reservations: 300, rentals: 220 },
    { month: "Sep", reservations: 350, rentals: 120 },
    { month: "Oct", reservations: 220, rentals: 140 },
    { month: "Nov", reservations: 400, rentals: 170 },
    { month: "Déc", reservations: 430, rentals: 130 },
  ],
  recentActivity: [
    {
      id: "activity-confirmed-1",
      type: "confirmed",
      title: "Demande confirmée",
      detail: "Perceuse Makita",
      status: "Confirmé",
    },
    {
      id: "activity-message-1",
      type: "message",
      title: "Nouveau message",
      detail: "Karim Atelier",
      status: "Message",
    },
    {
      id: "activity-completed-1",
      type: "completed",
      title: "Location terminée",
      detail: "Tondeuse Bosch",
      status: "Terminé",
    },
  ],
};
