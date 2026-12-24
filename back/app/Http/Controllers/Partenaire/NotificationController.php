<?php
namespace App\Http\Controllers\Partenaire;
use App\Http\Controllers\Controller;
use App\Services\NotificationsEspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
class NotificationController extends Controller
{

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
            'premium',
            'premium_expiration_proche',
        ]
    ];
    //changement entre les epaces notification envoi au bonne personne
    private function notificationsVisiblesPour(Request $request)
    {
        return NotificationsEspace::pour($request->user(), $request->route('espace'));
    }

   //filtre  pour le recupere sleon  categories ,perode lecture
    public function index(Request $request)
    {

        $request->validate([
            'categorie' => 'nullable|in:toutes,reservations,retours,evaluations,emails,paiements,premium',
            'lecture' => 'nullable|in:toutes,non_lues,lues',
            'periode' => 'nullable|in:toutes,aujourd_hui,7_jours'
        ]);

        $query = $this->notificationsVisiblesPour($request);


        $categorie = $request->input('categorie', 'toutes');

        if ($categorie !== 'toutes') {
            $query->whereIn(
                'type',
                $this->categories[$categorie]
            );
        }

       //les notifation lu ou non 
        $lecture = $request->input('lecture', 'toutes');

        if ($lecture === 'non_lues') {
            $query->where('lu', 0);
        } elseif ($lecture === 'lues') {
            $query->where('lu', 1);
        }

        //les notifiaction d'une periode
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
        //tri plus ancienne a la plus recent
        $notifications = $query
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->select('notifications.*')
            ->addSelect(['reservation_statut' => DB::table('reservations')
                ->whereColumn('reservations.id', 'notifications.reservation_id')->select('statut')])
            ->paginate(15);

        //preparer notification selon la categorie
        $notifications->getCollection()->transform(
            function ($notification) use ($request) {
                $notification->categorie = $this->trouverCategorie($notification->type);
                if ($request->route('espace') === 'client') {
                    $notification->href = NotificationsEspace::destinationClient($notification);
                }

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
   //cherch a quelle categorie appartient
    private function trouverCategorie($type)
    {
        foreach ($this->categories as $categorie => $types) {
            if (in_array($type, $types)) {
                return $categorie;
            }
        }

        return 'autres';
    }

    //comptage des notification non lu
    public function compterNonLues(Request $request)
    {
        $total = $this->notificationsVisiblesPour($request)
            ->where('lu', 0)
            ->count();

        return response()->json([
            'total_non_lues' => $total
        ], 200);
    }

   //  etat lu a 1 changer par parteneiare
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


    public function marquerToutesCommeLues(Request $request)
    {
        $this->notificationsVisiblesPour($request)
            ->where('lu', 0)
            ->update(['lu' => 1]);

        return response()->json([
            'message' => 'Toutes les notifications sont marquées comme lues.'
        ], 200);
    }

    //si ens supprime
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

//insertion dans la base de donner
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
