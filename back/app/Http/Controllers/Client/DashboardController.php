<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Services\NotificationsEspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        if (!$user->hasActiveRole('client')) {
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
                COALESCE(SUM(statut = 'refusee'), 0) AS refusees,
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

        $reservations = DB::table('reservations as r')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('utilisateurs as p', 'p.id', '=', 'o.partenaire_id')
            ->where('r.client_id', $user->id)
            ->where('r.statut', '!=', 'annulee')
            ->orderByDesc('r.created_at')
            ->orderByDesc('r.id')
            ->select([
                'r.id',
                'r.annonce_id',
                'r.date_debut',
                'r.date_fin',
                'r.statut',
                'r.motif_refus',
                'r.livraison_aller',
                'r.livraison_retour',
                'r.prix_total',
                'r.frais_livraison',
                'r.caution_montant',
                'o.nom as objet_nom',
                'o.photo as objet_photo',
                'p.surnom as partenaire_surnom',
                'p.prenom as partenaire_prenom',
                'p.nom as partenaire_nom',
            ]);

        if (Schema::hasTable('paiements')) {
            $reservations->addSelect(['montant_regle' => DB::table('paiements as paiement')
                ->whereColumn('paiement.reservation_id', 'r.id')
                ->where('paiement.type_paiement', 'location')
                ->where('paiement.statut', 'confirme')
                ->selectRaw('COALESCE(SUM(paiement.montant), 0)')]);
        }

        $reservations = $reservations->get();

        $activeRentals = DB::table('reservations as r')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('utilisateurs as p', 'p.id', '=', 'o.partenaire_id')
            ->where('r.client_id', $user->id)
            ->where('r.statut', 'confirmee')
            ->whereDate('r.date_fin', '>=', $today)
            ->orderBy('r.date_fin')
            ->get([
                'r.id',
                'r.date_fin as returnDate',
                'a.prix_par_jour as dailyRate',
                'o.nom as toolName',
                'o.photo',
                'p.prenom as ownerFirstName',
                'p.nom as ownerLastName',
            ])
            ->map(function ($rental) {
                $image = null;
                $imageUrl = null;
                $photo = trim((string) $rental->photo);

                if ($photo !== '' && preg_match('/^https?:\/\//i', $photo)) {
                    $imageUrl = $photo;
                } elseif ($photo !== '' && str_contains($photo, '/')) {
                    $imageUrl = '/storage/' . ltrim($photo, '/');
                } elseif ($photo !== '') {
                    $slug = strtolower(pathinfo($photo, PATHINFO_FILENAME));
                    $image = [
                        'perceuse' => 'drill',
                        'drill' => 'drill',
                        'ponceuse' => 'orbital-sander',
                        'orbital-sander' => 'orbital-sander',
                        'scie' => 'circular-saw',
                        'circular-saw' => 'circular-saw',
                        'echelle' => 'workshop',
                        'workshop' => 'workshop',
                        'niveau' => 'spirit-level',
                        'spirit-level' => 'spirit-level',
                        'meuleuse' => 'angle-grinder',
                        'angle-grinder' => 'angle-grinder',
                        'tondeuse' => 'garden',
                        'garden' => 'garden',
                    ][$slug] ?? null;
                }

                $price = rtrim(rtrim(number_format((float) $rental->dailyRate, 2, '.', ''), '0'), '.');

                return [
                    'id' => $rental->id,
                    'toolName' => $rental->toolName,
                    'ownerName' => trim($rental->ownerFirstName . ' ' . $rental->ownerLastName),
                    'returnDate' => $rental->returnDate,
                    'returnLabel' => 'Retour prévu le ' . $rental->returnDate,
                    'dailyPrice' => $price . ' MAD/j',
                    'image' => $image,
                    'imageUrl' => $imageUrl,
                ];
            });

        $messages = DB::table('messages as m')
            ->join('annonces as a', 'a.id', '=', 'm.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->where(function ($query) use ($user) {
                $query->where('m.expediteur_id', $user->id)
                    ->orWhere('m.destinataire_id', $user->id);
            })
            ->selectRaw(
                'CASE WHEN m.expediteur_id = ? THEN m.destinataire_id ELSE m.expediteur_id END AS contact_id',
                [$user->id],
            )
            ->addSelect(['m.date_envoi', 'o.nom as subject'])
            ->orderByDesc('m.date_envoi')
            ->limit(100)
            ->get();

        $unreadBySender = DB::table('messages')
            ->where('destinataire_id', $user->id)
            ->where('lu', 0)
            ->select('expediteur_id')
            ->selectRaw('COUNT(*) as unread')
            ->groupBy('expediteur_id')
            ->pluck('unread', 'expediteur_id');

        $conversationGroups = $messages->groupBy('contact_id')->take(5);
        $conversationUsers = DB::table('utilisateurs')
            ->whereIn('id', $conversationGroups->keys())
            ->get(['id', 'prenom', 'nom'])
            ->keyBy('id');
        $chatContacts = $conversationGroups
            ->map(function ($conversation, $contactId) use ($conversationUsers, $unreadBySender) {
                $contact = $conversationUsers->get($contactId);
                if (!$contact) {
                    return null;
                }

                return [
                    'id' => 'chat-' . $contactId,
                    'name' => trim($contact->prenom . ' ' . $contact->nom),
                    'subject' => $conversation->first()->subject,
                    'unread' => (int) $unreadBySender->get($contactId, 0),
                ];
            })
            ->filter()
            ->values();

        $availableFavoriteIds = Schema::hasTable('favoris')
            ? DB::table('favoris')
                ->where('client_id', $user->id)
                ->orderBy('id')
                ->pluck('outil_id')
                ->all()
            : [];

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

        $notifications = NotificationsEspace::pour($user, 'client')
            ->leftJoin('reservations as notification_reservation', 'notification_reservation.id', '=', 'notifications.reservation_id');

        $nonLues = (clone $notifications)->where('notifications.lu', 0)->count();
        $dernieres = $notifications
            ->orderByDesc('notifications.created_at')
            ->orderByDesc('notifications.id')
            ->limit(3)
            ->get([
                'notifications.id',
                'notifications.type',
                'notifications.message',
                Schema::hasColumn('notifications', 'action')
                    ? 'notifications.action'
                    : DB::raw('NULL as action'),
                'notifications.reservation_id',
                'notifications.reclamation_id',
                'notifications.created_at',
                'notifications.lu',
                'notification_reservation.statut as reservation_statut',
            ]);

        $activite = $dernieres->map(fn ($n) => [
            'id' => 'notif-' . $n->id,
            'type' => $n->type,
            'title' => $titres[$n->type] ?? 'Notification',
            'detail' => $n->message,
            'date' => $n->created_at,
        ]);

        $items = $dernieres->map(fn ($n) => [
            'id' => 'notif-' . $n->id,
            'notificationId' => (int) $n->id,
            'title' => $titres[$n->type] ?? 'Notification',
            'message' => $n->message,
            'time' => $n->created_at ? \Illuminate\Support\Carbon::parse($n->created_at)->format('d/m/Y H:i') : '',
            'category' => match ($n->type) {
                'demande_reservation', 'reservation', 'annulation', 'retour' => 'reservation',
                'annonce' => 'announcement',
                default => 'other',
            },
            'href' => match (true) {
                $n->type === 'reclamation' => '/dashboard/claims' . ($n->reclamation_id ? '?reclamation=' . $n->reclamation_id : ''),
                $n->action === 'payer_reservation' && $n->reservation_id !== null => '/dashboard/payments?reservation=' . $n->reservation_id,
                $n->type === 'reservation' && $n->reservation_statut === 'refusee' => '/dashboard/reservations?statut=refusee',
                default => null,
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
                ['id' => 'refused', 'title' => 'Refusées', 'value' => (int) $c->refusees, 'subtitle' => 'Demandes refusées'],
                ['id' => 'completed', 'title' => 'Terminées', 'value' => (int) $c->terminees, 'subtitle' => 'Projets'],
            ],
            'activeRentals' => $activeRentals,
            'reservations' => $reservations,
            'chatContacts' => $chatContacts,
            'availableFavoriteIds' => $availableFavoriteIds,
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

    public function profil(Request $request)
    {
        $user = $request->user();

        if (!$user->hasActiveRole('client')) {
            return response()->json(['message' => 'Réservé aux clients.'], 403);
        }

        $profil = DB::table('utilisateurs')
            ->where('id', $user->id)
            ->select(
                'id',
                'nom',
                'prenom',
                'surnom',
                'email',
                'telephone',
                'adresse',
                'ville',
                'statut_compte',
                'created_at'
            )
            ->first();

        $avisPublies = DB::table('evaluations as e')
            ->join('utilisateurs as p', 'e.cible_id', '=', 'p.id')
            ->leftJoin('reservations as r', 'e.reservation_id', '=', 'r.id')
            ->leftJoin('annonces as a', 'r.annonce_id', '=', 'a.id')
            ->leftJoin('objets as o', 'a.objet_id', '=', 'o.id')
            ->where('e.auteur_id', $user->id)
            ->where('e.type_evaluation', 'client_vers_partenaire')
            ->where('e.visible', 1)
            ->whereNotNull('e.note_personne')
            ->select(
                'e.id',
                'p.surnom as partenaire_surnom',
                'o.nom as objet_nom',
                'e.note_personne as note',
                'e.commentaire',
                'e.date_reponse as date_publication'
            )
            ->orderByDesc('e.date_reponse')
            ->get();

        $avisRecus = DB::table('evaluations as e')
            ->join('utilisateurs as p', 'e.auteur_id', '=', 'p.id')
            ->leftJoin('reservations as r', 'e.reservation_id', '=', 'r.id')
            ->leftJoin('annonces as a', 'r.annonce_id', '=', 'a.id')
            ->leftJoin('objets as o', 'a.objet_id', '=', 'o.id')
            ->where('e.cible_id', $user->id)
            ->where('e.type_evaluation', 'partenaire_vers_client')
            ->where('e.visible', 1)
            ->whereNotNull('e.note_personne')
            ->select(
                'e.id',
                'p.surnom as partenaire_surnom',
                'o.nom as objet_nom',
                'e.note_personne as note',
                'e.commentaire',
                'e.date_reponse as date_publication'
            )
            ->orderByDesc('e.date_reponse')
            ->get();

        $moyenne = $avisRecus->avg('note');

        return response()->json([
            'profil' => [
                'id' => $profil->id,
                'nom' => $profil->nom,
                'prenom' => $profil->prenom,
                'surnom' => $profil->surnom,
                'email' => $profil->email,
                'telephone' => $profil->telephone,
                'adresse' => $profil->adresse,
                'ville' => $profil->ville,
                'statut_compte' => $profil->statut_compte,
                'date_inscription' => $profil->created_at,
            ],
            'evaluation' => [
                'note_moyenne' => $moyenne !== null ? round((float) $moyenne, 2) : null,
                'nombre_avis_recus' => $avisRecus->count(),
                'avis_recus' => $avisRecus,
                'nombre_avis_publies' => $avisPublies->count(),
                'avis_publies' => $avisPublies,
            ],
        ]);
    }
}
