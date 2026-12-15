<?php
namespace App\Http\Controllers\Partenaire;
use App\Http\Controllers\Controller;
use App\Services\NotificationsEspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
class NotificationController extends Controller
{
    // Correspondance entre les catégories et les types
    private $categories = [
        'reservations' => [
            'demande_reservation',
            'reservation',
            'annulation'
        ],
        'retours' => [
            'retour'
        ],

        'evaluations' => [
            'evaluation'
        ],

        'emails' => [
            'email_evaluation',
            'email_confirmation'
        ],

        'paiements' => [
            'paiement'
        ],

        'premium' => [
            'premium'
        ]
    ];

    private function notificationsVisiblesPour(Request $request)
    {
        return NotificationsEspace::pour($request->user(), $request->route('espace'));
    }

    // Afficher les notifications avec les filtres
    public function index(Request $request)
    {

        $request->validate([
            'categorie' => 'nullable|in:toutes,reservations,retours,evaluations,emails,paiements,premium',
            'lecture' => 'nullable|in:toutes,non_lues,lues',
            'periode' => 'nullable|in:toutes,aujourd_hui,7_jours'
        ]);

        $query = $this->notificationsVisiblesPour($request);

        // 1. Filtrer par catégorie
        $categorie = $request->input('categorie', 'toutes');

        if ($categorie !== 'toutes') {
            $query->whereIn(
                'type',
                $this->categories[$categorie]
            );
        }

        // 2. Filtrer par état de lecture
        $lecture = $request->input('lecture', 'toutes');

        if ($lecture === 'non_lues') {
            $query->where('lu', 0);
        } elseif ($lecture === 'lues') {
            $query->where('lu', 1);
        }

        // 3. Filtrer par période
        $periode = $request->input('periode', 'toutes');

        if ($periode === 'aujourd_hui') {
            $query->whereDate('created_at', today());
        } elseif ($periode === '7_jours') {
            $query->where(
                'created_at',
                '>=',
                now()->subDays(7)
            );
        }
        // Récupérer les notifications les plus récentes
        $notifications = $query
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->select('notifications.*')
            ->addSelect(['reservation_statut' => DB::table('reservations')
                ->whereColumn('reservations.id', 'notifications.reservation_id')->select('statut')])
            ->paginate(15);

        // Ajouter la catégorie lisible pour le frontend
        $notifications->getCollection()->transform(
            function ($notification) {
                $notification->categorie =
                    $this->trouverCategorie($notification->type);

                return $notification;
            }
        );
        return response()->json([
            'message' => 'Notifications récupérées avec succès.',
            'total' => $notifications->total(),
            'non_lues' => $this->notificationsVisiblesPour($request)
                ->where('lu', 0)
                ->count(),
            'notifications' => $notifications
        ], 200);
    }

    // Trouver la catégorie correspondant au type
    private function trouverCategorie($type)
    {
        foreach ($this->categories as $categorie => $types) {
            if (in_array($type, $types)) {
                return $categorie;
            }
        }

        return 'autres';
    }

    // Compter les notifications non lues
    public function compterNonLues(Request $request)
    {
        $total = $this->notificationsVisiblesPour($request)
            ->where('lu', 0)
            ->count();

        return response()->json([
            'total_non_lues' => $total
        ], 200);
    }

    // Marquer une notification comme lue
    public function marquerCommeLue(Request $request, int $id)
    {
        $notification = $this->notificationsVisiblesPour($request)
            ->where('id', $id)
            ->first();

        if (!$notification) {
            return response()->json([
                'message' => 'Notification introuvable.'
            ], 404);
        }

        $this->notificationsVisiblesPour($request)
            ->where('id', $id)
            ->update(['lu' => 1]);

        return response()->json([
            'message' => 'Notification marquée comme lue.'
        ], 200);
    }

    // Marquer toutes les notifications comme lues
    public function marquerToutesCommeLues(Request $request)
    {
        $this->notificationsVisiblesPour($request)
            ->where('lu', 0)
            ->update(['lu' => 1]);

        return response()->json([
            'message' => 'Toutes les notifications sont marquées comme lues.'
        ], 200);
    }

    // Supprimer une notification
    public function supprimer(Request $request, int $id)
    {
        $deleted = $this->notificationsVisiblesPour($request)
            ->where('id', $id)
            ->delete();

        if (!$deleted) {
            return response()->json([
                'message' => 'Notification introuvable.'
            ], 404);
        }

        return response()->json([
            'message' => 'Notification supprimée avec succès.'
        ], 200);
    }

// Créer une notification
private function creerNotification(
    int $utilisateurId,
    string $type,
    string $message,
    ?int $reservationId = null,
    ?int $annonceId = null,
    ?int $reclamationId = null
) {
    return DB::table('notifications')->insertGetId([
        'utilisateur_id' => $utilisateurId,
        'type' => $type,
        'reservation_id' => $reservationId,
        'annonce_id' => $annonceId,
        'reclamation_id' => $reclamationId,
        'message' => $message,
        'lu' => 0,
        'created_at' => now()
    ]);
}
}
