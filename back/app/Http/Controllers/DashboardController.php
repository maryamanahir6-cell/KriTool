<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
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

        // Les clés correspondent à ce que lit déjà le front (Overview.jsx, ProgressDonut.jsx)
        return response()->json([
            'user' => [
                'name'      => $user->prenom,
                'firstName' => $user->prenom,
                'initials'  => mb_strtoupper(mb_substr($user->prenom, 0, 1) . mb_substr($user->nom, 0, 1)),
            ],
            'notifications' => ['unreadCount' => $nonLues],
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
