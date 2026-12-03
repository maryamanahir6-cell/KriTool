<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function markNotificationRead(Request $request, int $notification)
    {
        DB::table('notifications')
            ->where('id', $notification)
            ->where('utilisateur_id', $request->user()->id)
            ->update(['lu' => 1]);

        return response()->json(['message' => 'Notification marquée comme lue']);
    }

    public function markAllNotificationsRead(Request $request)
    {
        DB::table('notifications')
            ->where('utilisateur_id', $request->user()->id)
            ->where('lu', 0)
            ->update(['lu' => 1]);

        return response()->json(['message' => 'Toutes les notifications ont été marquées comme lues']);
    }

    // GET /api/client/dashboard  (route protégée par auth:sanctum)
    public function index(Request $request)
    {
        $user    = $request->user();
        $today   = now()->toDateString();
        $semaine = now()->subDays(7)->toDateTimeString();

        // 1) Compteurs des 4 cartes : une seule requête SQL
        // "total" ignore les réservations annulées et refusées
        $c = DB::table('reservations')
            ->where('client_id', $user->id)
            ->selectRaw("
                COALESCE(SUM(statut NOT IN ('annulee','refusee')), 0)                          AS total,
                COALESCE(SUM(statut NOT IN ('annulee','refusee') AND created_at >= ?), 0)       AS cette_semaine,
                COALESCE(SUM(statut = 'en_attente'), 0)                                         AS en_attente,
                COALESCE(SUM(statut = 'confirmee' AND date_debut <= ?), 0)                      AS en_cours,
                COALESCE(SUM(statut = 'terminee'), 0)                                           AS terminees
            ", [$semaine, $today])
            ->first();

        $total      = (int) $c->total;
        $terminees  = (int) $c->terminees;
        $enCours    = (int) $c->en_cours;
        $enAttente  = (int) $c->en_attente;

        // Carte "Satisfaction / Progression - Ce mois-ci" :
        // réservations dont la location commence ce mois-ci (hors annulées/refusées)
        $m = DB::table('reservations')
            ->where('client_id', $user->id)
            ->whereYear('date_debut', now()->year)
            ->whereMonth('date_debut', now()->month)
            ->selectRaw("
                COALESCE(SUM(statut NOT IN ('annulee','refusee')), 0)      AS total,
                COALESCE(SUM(statut = 'terminee'), 0)                      AS terminees,
                COALESCE(SUM(statut = 'confirmee'), 0)                     AS en_cours,
                COALESCE(SUM(statut = 'en_attente'), 0)                    AS en_attente
            ")
            ->first();
        $moisTotal = (int) $m->total;
        $pourcent  = $moisTotal > 0 ? (int) round($m->terminees / $moisTotal * 100) : 0;


        // 3) Activité récente = dernières notifications
        $titres = [
            'demande_reservation' => 'Demande envoyée',
            'reservation'         => 'Réservation mise à jour',
            'annulation'          => 'Réservation annulée',
            'retour'              => 'Location terminée',
            'caution'             => 'Caution',
            'evaluation'          => 'Avis à donner',
            'reclamation'         => 'Réclamation',
            'annonce'             => 'Annonce',
            'compte'              => 'Compte',
        ];
        $activite = DB::table('notifications')
            ->where('utilisateur_id', $user->id)
            ->orderByDesc('created_at')->limit(3)
            ->get(['id', 'type', 'message', 'created_at'])
            ->map(fn ($n) => [
                'id'     => 'notif-' . $n->id,
                'type'   => $n->type,
                'title'  => $titres[$n->type] ?? 'Notification',
                'detail' => $n->message,
                'date'   => $n->created_at,
            ]);

        $nonLues = DB::table('notifications')
            ->where('utilisateur_id', $user->id)->where('lu', 0)->count();

        $notificationRows = DB::table('notifications')
            ->where('utilisateur_id', $user->id)
            ->orderByDesc('created_at')
            ->limit(50)
            ->get(['id', 'type', 'reservation_id', 'annonce_id', 'reclamation_id', 'message', 'lu', 'created_at']);

        $notificationItems = $notificationRows->map(function ($notification) use ($titres) {
            $category = match ($notification->type) {
                'demande_reservation', 'reservation', 'annulation', 'retour', 'caution', 'evaluation' => 'reservation',
                'annonce' => 'announcement',
                'reclamation', 'compte' => 'comment',
                default => 'reservation',
            };

            $href = match ($notification->type) {
                'annonce' => '/explorer',
                'reclamation', 'evaluation' => '/dashboard/reviews',
                'annulation', 'retour', 'caution', 'demande_reservation', 'reservation' => '/dashboard/reservations',
                default => '/dashboard/notifications',
            };

            $createdAt = $notification->created_at ? now()->parse($notification->created_at) : now();
            $diffMinutes = max(0, $createdAt->diffInMinutes(now()));
            $time = $diffMinutes < 60
                ? ($diffMinutes <= 1 ? 'À l\'instant' : 'Il y a ' . $diffMinutes . ' min')
                : ($diffMinutes < 1440
                    ? 'Il y a ' . intdiv($diffMinutes, 60) . ' h'
                    : ($createdAt->isYesterday() ? 'Hier' : $createdAt->locale('fr')->diffForHumans()));
            $period = $createdAt->isToday()
                ? 'Aujourd’hui'
                : ($createdAt->isYesterday() ? 'Hier' : $createdAt->locale('fr')->isoFormat('D MMMM YYYY'));

            return [
                'id' => (string) $notification->id,
                'category' => $category,
                'title' => $titres[$notification->type] ?? 'Notification',
                'message' => $notification->message,
                'detail' => null,
                'time' => $time,
                'period' => $period,
                'read' => (bool) $notification->lu,
                'href' => $href,
            ];
        })->values();

        $activeRentals = DB::table('reservations')
            ->join('annonces', 'annonces.id', '=', 'reservations.annonce_id')
            ->join('objets', 'objets.id', '=', 'annonces.objet_id')
            ->join('utilisateurs as partenaires', 'partenaires.id', '=', 'objets.partenaire_id')
            ->where('reservations.client_id', $user->id)
            ->whereIn('reservations.statut', ['en_attente', 'confirmee'])
            ->where('reservations.date_fin', '>=', $today)
            ->orderBy('reservations.date_fin')
            ->get([
                'reservations.id',
                'reservations.date_fin',
                'reservations.statut',
                'objets.nom as tool_name',
                'objets.photo',
                'objets.marque',
                'objets.modele',
                'partenaires.prenom as partner_first_name',
                'partenaires.nom as partner_last_name',
                'annonces.prix_par_jour',
            ])
            ->map(function ($rental) use ($today) {
                $toolName = trim(($rental->marque ?? '') . ' ' . ($rental->modele ?? ''))
                    ?: $rental->tool_name;
                $ownerName = trim($rental->partner_first_name . ' ' . $rental->partner_last_name);
                $isTomorrow = $rental->date_fin === now()->addDay()->toDateString();

                return [
                    'id' => 'rent-' . $rental->id,
                    'toolName' => $toolName,
                    'ownerName' => $ownerName,
                    'returnDate' => $rental->date_fin,
                    'returnLabel' => $isTomorrow ? 'Retour demain' : 'Retour prévu',
                    'dailyPrice' => number_format((float) $rental->prix_par_jour, 0, ',', ' ') . ' MAD/j',
                    'urgent' => $rental->date_fin <= now()->addDay()->toDateString(),
                    'imageUrl' => $rental->photo ? '/storage/objets/' . $rental->photo : null,
                ];
            })->values();

        // Les clés correspondent à ce que lit déjà le front (Overview.jsx, ProgressDonut.jsx)
        return response()->json([
            // Bloc "compte" affiché en haut à droite (nom, prénom, rôle)
            'user' => [
                'name'      => $user->prenom,
                'firstName' => $user->prenom,
                'lastName'  => $user->nom,
                'fullName'  => trim($user->prenom . ' ' . $user->nom),
                'initials'  => mb_strtoupper(mb_substr($user->prenom, 0, 1) . mb_substr($user->nom, 0, 1)),
                'role'      => $user->role,
                'roleLabel' => match ($user->role) {
                    'client'     => 'Client',
                    'partenaire' => 'Partenaire',
                    'admin'      => 'Administrateur',
                    default      => ucfirst((string) $user->role),
                },
            ],
            'notifications' => [
                'unreadCount' => $nonLues,
                'items' => $notificationItems,
            ],
            'activeRentals' => $activeRentals,
            'stats' => [
                ['id' => 'reservations', 'title' => 'Réservations', 'value' => $total,
                 'subtitle' => '+' . (int) $c->cette_semaine . ' cette semaine'],
                ['id' => 'pending',   'title' => 'En attente', 'value' => $enAttente, 'subtitle' => 'Demandes'],
                ['id' => 'active',    'title' => 'En cours',   'value' => $enCours,   'subtitle' => 'Aujourd’hui'],
                ['id' => 'completed', 'title' => 'Terminées',  'value' => $terminees, 'subtitle' => 'Projets'],
            ],
            'progress' => [
                'percentage' => $pourcent,
                'breakdown'  => [
                    ['id' => 'completed',   'label' => 'Terminées',  'count' => (int) $m->terminees,  'color' => 'blue'],
                    ['id' => 'in-progress', 'label' => 'En cours',   'count' => (int) $m->en_cours,   'color' => 'orange'],
                    ['id' => 'pending',     'label' => 'En attente', 'count' => (int) $m->en_attente, 'color' => 'gray'],
                ],
            ],

            'recentActivity' => $activite,
        ]);
    }
}
