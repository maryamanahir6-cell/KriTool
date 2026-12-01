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
    percent: 78,
    completed: 24,
    active: 7,
    pending: 4,
  },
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
