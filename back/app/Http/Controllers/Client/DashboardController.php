<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        if ($user->role !== 'client') {
            return response()->json(['message' => 'Réservé aux clients.'], 403);
        }

        $maintenant = now();
        $today = $maintenant->toDateString();
        $semaine = $maintenant->copy()->subDays(7)->toDateTimeString();

        $c = DB::table('reservations')
            ->where('client_id', $user->id)
            ->selectRaw("
                COALESCE(SUM(statut NOT IN ('annulee','refusee')), 0) AS total,
                COALESCE(SUM(statut NOT IN ('annulee','refusee') AND created_at >= ?), 0) AS cette_semaine,
                COALESCE(SUM(statut = 'en_attente'), 0) AS en_attente,
                COALESCE(SUM(statut = 'confirmee' AND date_debut <= ?), 0) AS en_cours,
                COALESCE(SUM(statut = 'terminee'), 0) AS terminees
            ", [$semaine, $today])
            ->first();

        $m = DB::table('reservations')
            ->where('client_id', $user->id)
            ->whereYear('date_debut', $maintenant->year)
            ->whereMonth('date_debut', $maintenant->month)
            ->selectRaw("
                COALESCE(SUM(statut NOT IN ('annulee','refusee')), 0) AS total,
                COALESCE(SUM(statut = 'terminee'), 0) AS terminees,
                COALESCE(SUM(statut = 'confirmee'), 0) AS en_cours,
                COALESCE(SUM(statut = 'en_attente'), 0) AS en_attente
            ")
            ->first();

        $moisTotal = (int) $m->total;
        $pourcent = $moisTotal > 0 ? (int) round($m->terminees / $moisTotal * 100) : 0;

        $titres = [
            'demande_reservation' => 'Demande envoyée',
            'reservation' => 'Réservation mise à jour',
            'annulation' => 'Réservation annulée',
            'retour' => 'Location terminée',
            'caution' => 'Caution',
            'evaluation' => 'Avis à donner',
            'reclamation' => 'Réclamation',
            'annonce' => 'Annonce',
            'compte' => 'Compte',
        ];

        $notifications = DB::table('notifications')
            ->where('utilisateur_id', $user->id);

        $nonLues = (clone $notifications)->where('lu', 0)->count();
        $dernieres = $notifications->orderByDesc('created_at')->orderByDesc('id')->limit(3)
            ->get(['id', 'type', 'message', 'created_at', 'lu']);

        $activite = $dernieres->map(fn ($n) => [
            'id' => 'notif-' . $n->id,
            'type' => $n->type,
            'title' => $titres[$n->type] ?? 'Notification',
            'detail' => $n->message,
            'date' => $n->created_at,
        ]);

        $items = $dernieres->map(fn ($n) => [
            'id' => 'notif-' . $n->id,
            'title' => $titres[$n->type] ?? 'Notification',
            'message' => $n->message,
            'time' => $n->created_at ? \Illuminate\Support\Carbon::parse($n->created_at)->format('d/m/Y H:i') : '',
            'category' => match ($n->type) {
                'demande_reservation', 'reservation', 'annulation', 'retour' => 'reservation',
                'annonce' => 'announcement',
                default => 'other',
            },
            'read' => (bool) $n->lu,
        ]);

        return response()->json([
            'user' => [
                'name' => $user->prenom,
                'firstName' => $user->prenom,
                'initials' => mb_strtoupper(mb_substr($user->prenom, 0, 1) . mb_substr($user->nom, 0, 1)),
            ],
            'notifications' => ['unreadCount' => $nonLues, 'items' => $items],
            'stats' => [
                ['id' => 'reservations', 'title' => 'Réservations', 'value' => (int) $c->total,
                 'subtitle' => '+' . (int) $c->cette_semaine . ' cette semaine'],
                ['id' => 'pending', 'title' => 'En attente', 'value' => (int) $c->en_attente, 'subtitle' => 'Demandes'],
                ['id' => 'active', 'title' => 'En cours', 'value' => (int) $c->en_cours, 'subtitle' => 'Aujourd’hui'],
                ['id' => 'completed', 'title' => 'Terminées', 'value' => (int) $c->terminees, 'subtitle' => 'Projets'],
            ],
            'progress' => [
                'percentage' => $pourcent,
                'breakdown' => [
                    ['id' => 'completed', 'label' => 'Terminées', 'count' => (int) $m->terminees, 'color' => 'blue'],
                    ['id' => 'in-progress', 'label' => 'En cours', 'count' => (int) $m->en_cours, 'color' => 'orange'],
                    ['id' => 'pending', 'label' => 'En attente', 'count' => (int) $m->en_attente, 'color' => 'gray'],
                ],
            ],
            'recentActivity' => $activite,
        ]);
    }
}
