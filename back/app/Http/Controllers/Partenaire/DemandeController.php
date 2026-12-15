<?php
namespace App\Http\Controllers\Partenaire;
use App\Http\Controllers\Controller;
use App\Services\Session2faPartenaire;
use App\Services\ConfirmationReservation;
use App\Services\CodeParEmail;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class DemandeController extends Controller
{
     //on verifier le parteneire connecte
    private function partenaireConnecte(Request $request)
    {
        $user = $request->user();

        abort_if(!$user || $user->role !== 'partenaire', 403,
            'Accès réservé aux partenaires.');

        return $user;
    }

    //Vérifier que la réservation appartient au partenaire
    private function reservationDuPartenaire(int $id, int $partenaireId)
    {
        $reservation = DB::table('reservations as r')
            ->join('annonces as a', 'r.annonce_id', '=', 'a.id')
            ->join('objets as o', 'a.objet_id', '=', 'o.id')
            ->where('r.id', $id)
            ->where('o.partenaire_id', $partenaireId)
            ->select(
                'r.*',
                'a.objet_id',
                'a.prix_par_jour',
                'a.ville',
                'a.livraison_possible',
                'a.frais_livraison',
                'o.nom as objet_nom',
                'o.partenaire_id'
            )
            ->first();

        abort_if(!$reservation, 404, 'Demande introuvable.');

        return $reservation;
    }

    /**
     * Expire une demande si son délai de réponse de 24 heures est dépassé.
     * Retourne true si la demande est expirée (ou vient de l'être).
     */
    private function verifierEtExpirerDemande(int $reservationId): bool
    {
        return DB::transaction(function () use ($reservationId) {
            $reservation = DB::table('reservations')
                ->where('id', $reservationId)
                ->lockForUpdate()
                ->first();

            if (!$reservation) {
                return false;
            }

            if ($reservation->statut === 'expiree') {
                return true;
            }

            if ($reservation->statut !== 'en_attente') {
                return false;
            }

            $dateLimite = Carbon::parse($reservation->created_at)->addHours(24);

            if (now()->lt($dateLimite)) {
                return false;
            }

            DB::table('reservations')
                ->where('id', $reservationId)
                ->update(['statut' => 'expiree']);

            DB::table('notifications')->insert([
                'utilisateur_id' => $reservation->client_id,
                'type' => 'reservation',
                'annonce_id' => $reservation->annonce_id,
                'reservation_id' => $reservation->id,
                'message' => 'Votre demande de réservation a expiré car le partenaire n’a pas répondu dans les 24 heures.',
                'lu' => false,
                'created_at' => now(),
            ]);

            return true;
        });
    }

    /** Expire toutes les demandes en attente du partenaire dont le délai est dépassé. */
    private function expirerDemandesEnRetard(int $partenaireId): void
    {
        $ids = DB::table('reservations as r')
            ->join('annonces as a', 'r.annonce_id', '=', 'a.id')
            ->join('objets as o', 'a.objet_id', '=', 'o.id')
            ->where('o.partenaire_id', $partenaireId)
            ->where('r.statut', 'en_attente')
            ->where('r.created_at', '<=', now()->subHours(24))
            ->pluck('r.id');

        foreach ($ids as $id) {
            $this->verifierEtExpirerDemande((int) $id);
        }
    }

    //3. Générer et envoyer un code 2FA
    // Vérifie d'abord si une vérification 2FA valide existe déjà pour cette reservation-partenaire
    private function envoyerCodeDemande($user, int $reservationId, string $usage): array
    {
        [$code, $expiration] = CodeParEmail::generer($user->id, $reservationId, $usage);
        $secondes = CodeParEmail::DUREE_SECONDES;
        Mail::raw(
            "Bonjour {$user->prenom},\n\nVotre code de vérification KriTool est : {$code}.\nIl est valable {$secondes} secondes.",
            fn ($message) => $message->to($user->email)->subject('Votre code de vérification KriTool'),
        );

        return CodeParEmail::horloge($expiration);
    }

    // 5. Afficher les demandes reçues
    //GET /api/partenaire/demandes
    public function listerDemandes(Request $request)
    {
        $user = $this->partenaireConnecte($request);

        // Mettre à jour les demandes dépassant le délai avant de les afficher.
        $this->expirerDemandesEnRetard((int) $user->id);

        $demandes = DB::table('reservations as r')
            ->join('annonces as a', 'r.annonce_id', '=', 'a.id')
            ->join('objets as o', 'a.objet_id', '=', 'o.id')
            ->join('utilisateurs as c', 'r.client_id', '=', 'c.id')
            ->where('o.partenaire_id', $user->id)
            ->whereNotIn('r.statut', ['annulee', 'expiree'])
            ->select(
                'r.id',
                'r.annonce_id',
                'r.date_debut',
                'r.date_fin',
                'r.statut',
                'r.created_at',
                'r.total_a_payer',
                'o.nom as objet_nom',
                'c.surnom as client_surnom'
            )
            ->orderByDesc('r.created_at')
            ->get()
            ->map(function ($demande) {
                $dateLimite = Carbon::parse($demande->created_at)->addHours(24);
                $demande->date_limite_reponse = $dateLimite->toDateTimeString();
                $demande->temps_restant_secondes = max(0, now()->diffInSeconds($dateLimite, false));
                return $demande;
            });

        return response()->json($demandes);
    }

    // Nouveau : Vérifier si le 2FA a été validé pour cette demande
    public function verification2faStatut(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);
        $reservation = $this->reservationDuPartenaire($id, $user->id);

        $verifie = app(Session2faPartenaire::class)
            ->estVerifiee($request);

        return response()->json([
            'verifie' => $verifie,
            'reservation_id' => $id
        ]);
    }

    //6. Afficher le détail d'une demande
    
   // GET /api/partenaire/demandes/{id}
    public function afficherDossier(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $reservation = $this->reservationDuPartenaire($id, $user->id);

        if ($this->verifierEtExpirerDemande($id)) {
            abort(404, 'Demande introuvable.');
        }

        if (!app(Session2faPartenaire::class)->estVerifiee($request)) {
            return response()->json([
                'code' => 'VERIFICATION_NECESSAIRE',
            ], 403);
        }

        $client = DB::table('utilisateurs')
            ->where('id', $reservation->client_id)
            ->select('surnom')
            ->first();

        $dateLimite = Carbon::parse($reservation->created_at)->addHours(24);
        $reservation->date_limite_reponse = $dateLimite->toDateTimeString();
        $reservation->temps_restant_secondes = max(
            0,
            now()->diffInSeconds($dateLimite, false)
        );

        return response()->json([
            'reference' => 'RES-' . $reservation->id,
            'reservation' => $reservation,
            'client' => $client,
        ]);
    }


   //7. Envoyer un code pour accepter une demande
   // POST /api/partenaire/demandes/{id}/envoyer-code

    public function envoyerCodeAcceptation(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $reservation = $this->reservationDuPartenaire($id, $user->id);

        if ($this->verifierEtExpirerDemande($id)) {
            return response()->json(['code' => 'DEMANDE_EXPIREE'], 422);
        }

        if (app(Session2faPartenaire::class)->estVerifiee($request)) {
            return response()->json([
                'message' => 'La vérification 2FA de votre session est déjà effectuée.'
            ]);
        }

        $horloge = $this->envoyerCodeDemande($user, $reservation->id, 'session_demande');

        return response()->json(['message' => 'Un code a été envoyé à votre adresse e-mail.'] + $horloge);
    }

    public function verifierCodeSession(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $data = $request->validate([
            'code' => 'required|digits:6',
        ]);

        $reservation = $this->reservationDuPartenaire($id, $user->id);

        if ($this->verifierEtExpirerDemande($id)) {
            return response()->json(['code' => 'DEMANDE_EXPIREE'], 422);
        }

        $resultat = CodeParEmail::verifier(
            $user->id,
            $reservation->id,
            'session_demande',
            $data['code']
        );

        if ($resultat !== []) {
            return response()->json($resultat, $resultat['code'] === 'CODE_TENTATIVES_MAX' ? 429 : 422);
        }

        app(Session2faPartenaire::class)->verifier($request);

        return response()->json([
            'message' => 'Session partenaire vérifiée.',
            'verifie' => true,
        ]);
    }

    // | 8. Vérifier le code et accepter la demande
     //POST /api/partenaire/demandes/{id}/accepter
    public function accepterDemande(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        // Vérifier que la réservation appartient au partenaire
        $reservation = $this->reservationDuPartenaire($id, $user->id);

        if ($this->verifierEtExpirerDemande($id)) {
            return response()->json(['code' => 'DEMANDE_EXPIREE'], 422);
        }

        if ($reservation->statut !== 'en_attente') {
            return response()->json([
                'code' => 'DEMANDE_DEJA_TRAITEE',
            ], 422);
        }

        if (!app(Session2faPartenaire::class)->estVerifiee($request)) {
            return response()->json([
                'code' => 'VERIFICATION_NECESSAIRE',
            ], 403);
        }

        // Vérifier le stock et confirmer dans une transaction
        $confirmation = DB::transaction(function () use ($id, $user) {

            $r = DB::table('reservations')
                ->where('id', $id)
                ->lockForUpdate()
                ->first();

            if (!$r || $r->statut !== 'en_attente') {
                return [
                    'success' => false,
                    'code' => $r && $r->statut === 'expiree' ? 'DEMANDE_EXPIREE' : 'DEMANDE_DEJA_TRAITEE',
                ];
            }

            if (now()->gte(Carbon::parse($r->created_at)->addHours(24))) {
                DB::table('reservations')->where('id', $id)->update(['statut' => 'expiree']);
                DB::table('notifications')->insert([
                    'utilisateur_id' => $r->client_id,
                    'type' => 'reservation',
                    'annonce_id' => $r->annonce_id,
                    'reservation_id' => $r->id,
                    'message' => 'Votre demande de réservation a expiré car le partenaire n’a pas répondu dans les 24 heures.',
                    'lu' => false,
                    'created_at' => now(),
                ]);
                return ['success' => false, 'code' => 'DEMANDE_EXPIREE'];
            }

            $annonce = DB::table('annonces')
                ->where('id', $r->annonce_id)
                ->lockForUpdate()
                ->first();

            if (!$annonce) {
                return [
                    'success' => false,
                    'message' => 'Annonce introuvable.'
                ];
            }

            $objet = DB::table('objets')
                ->where('id', $annonce->objet_id)
                ->lockForUpdate()
                ->first();

            if (!$objet) {
                return [
                    'success' => false,
                    'message' => 'Objet introuvable.'
                ];
            }

            $autreReservationConfirmee = DB::table('reservations as autre')
                ->join(
                    'annonces as autre_annonce',
                    'autre_annonce.id',
                    '=',
                    'autre.annonce_id'
                )
                ->where('autre_annonce.objet_id', $objet->id)
                ->where('autre.id', '!=', $id)
                ->whereIn('autre.statut', ['confirmee', 'en_cours', 'terminee'])
                ->whereDate('autre.date_debut', '<=', $r->date_fin)
                ->whereDate('autre.date_fin', '>=', $r->date_debut)
                ->exists();

            if ($autreReservationConfirmee) {
                return [
                    'success' => false,
                    'code' => 'OBJET_DEJA_RESERVE',
                ];
            }

            // Confirmer la réservation
            DB::table('reservations')
                ->where('id', $id)
                ->update([
                    'statut' => 'confirmee',
                    'date_confirmation' => now(),
                ]);

            // Notifier le client
            DB::table('notifications')->insert([
                'utilisateur_id' => $r->client_id,
                'type' => 'reservation',
                'annonce_id' => $r->annonce_id,
                'reservation_id' => $r->id,
                'action' => 'payer_reservation',
                'message' => mb_substr("Votre réservation de {$objet->nom} a été acceptée. Vous pouvez maintenant la payer.", 0, 255),
                'lu' => false,
                'created_at' => now(),
            ]);

            DB::table('emails_confirmation_reservation')->insert(['reservation_id' => $id]);
            DB::afterCommit(fn () => app(ConfirmationReservation::class)->envoyer($id));

            return ['success' => true];
        }, 3);

        if (!$confirmation['success']) {
            return response()->json([
                'code' => $confirmation['code'] ?? 'DEMANDE_DEJA_TRAITEE',
            ], 422);
        }

        return response()->json([
            'message' => 'Réservation confirmée avec succès.',
            'reference' => 'RES-' . $id,
            'statut' => 'confirmee',
        ]);
    }

    //Refuser une demande
   // PATCH /api/partenaire/demandes/{id}/refuser
    public function refuserDemande(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $data = $request->validate([
            'motif_refus' => 'required|string|max:255',
        ]);

        if (trim($data['motif_refus']) === '') {
            return response()->json([
                'message' => 'Le motif de refus est obligatoire.'
            ], 422);
        }

        $reservation = $this->reservationDuPartenaire($id, $user->id);

        if ($this->verifierEtExpirerDemande($id)) {
            return response()->json(['code' => 'DEMANDE_EXPIREE'], 422);
        }

        if ($reservation->statut !== 'en_attente') {
            return response()->json([
                'code' => 'DEMANDE_DEJA_TRAITEE',
            ], 422);
        }

        if (!app(Session2faPartenaire::class)->estVerifiee($request)) {
            return response()->json([
                'code' => 'VERIFICATION_NECESSAIRE',
            ], 403);
        }

        $refusee = DB::transaction(function () use ($id, $data, $reservation) {

            $r = DB::table('reservations')
                ->where('id', $id)
                ->lockForUpdate()
                ->first();

            if (!$r || $r->statut !== 'en_attente') {
                return false;
            }

            if (now()->gte(Carbon::parse($r->created_at)->addHours(24))) {
                DB::table('reservations')->where('id', $id)->update(['statut' => 'expiree']);
                DB::table('notifications')->insert([
                    'utilisateur_id' => $r->client_id,
                    'type' => 'reservation',
                    'annonce_id' => $r->annonce_id,
                    'reservation_id' => $r->id,
                    'message' => 'Votre demande de réservation a expiré car le partenaire n’a pas répondu dans les 24 heures.',
                    'lu' => false,
                    'created_at' => now(),
                ]);
                return false;
            }

            DB::table('reservations')
                ->where('id', $id)
                ->update([
                    'statut' => 'refusee',
                    'motif_refus' => trim($data['motif_refus']),
                ]);

            DB::table('notifications')->insert([
                'utilisateur_id' => $reservation->client_id,
                'type' => 'reservation',
                'annonce_id' => $reservation->annonce_id,
                'reservation_id' => $id,
                'message' => 'Votre demande de réservation a été refusée.',
                'lu' => false,
                'created_at' => now(),
            ]);

            return true;
        });

        if (!$refusee) {
            return response()->json([
                'code' => 'DEMANDE_DEJA_TRAITEE',
            ], 422);
        }

        return response()->json([
            'message' => 'Demande refusée avec succès.'
        ]);
    }

     // 10. Envoyer un code pour consulter la fiche client
   //POST /api/partenaire/demandes/{id}/client/envoyer-code
    public function envoyerCodeFicheClient(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $reservation = $this->reservationDuPartenaire($id, $user->id);

        $horloge = $this->envoyerCodeDemande($user, $reservation->id, 'fiche_client');

        return response()->json(['message' => 'Un code a été envoyé à votre adresse e-mail.'] + $horloge);
    }


    /*
    Vérifier le code pour la fiche client
    POST /api/partenaire/demandes/{id}/client/verifier-code
    */

    public function verifierCodeFicheClient(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $data = $request->validate([
            'code' => 'required|digits:6',
        ]);

        $reservation = $this->reservationDuPartenaire($id, $user->id);

        $resultat = CodeParEmail::verifier(
            $user->id,
            $reservation->id,
            'fiche_client',
            $data['code']
        );

        if ($resultat !== []) {
            return response()->json($resultat, $resultat['code'] === 'CODE_TENTATIVES_MAX' ? 429 : 422);
        }

        // Créer un jeton temporaire pour accéder à cette fiche
        $token = Str::random(60);

        Cache::store('file')->put(
            'fiche_client:' . hash('sha256', $token),
            [
                'partenaire_id' => $user->id,
                'reservation_id' => $reservation->id,
            ],
            now()->addMinutes(2)
        );

        return response()->json([
            'message' => 'Code vérifié. Vous pouvez consulter la fiche client.',
            'fiche_client_token' => $token,
            'expiration_minutes' => 2,
        ]);
    }

    public function autoriserFicheClient(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);
        $reservation = $this->reservationDuPartenaire($id, $user->id);

        if (!app(Session2faPartenaire::class)->estVerifiee($request)) {
            return response()->json([
                'code' => 'VERIFICATION_NECESSAIRE',
            ], 403);
        }

        $token = Str::random(60);

        Cache::store('file')->put(
            'fiche_client:' . hash('sha256', $token),
            [
                'partenaire_id' => $user->id,
                'reservation_id' => $reservation->id,
            ],
            now()->addMinutes(2)
        );

        return response()->json([
            'fiche_client_token' => $token,
            'expiration_minutes' => 2,
        ]);
    }


    //  Vérifier le jeton temporaire de la fiche client
    
    private function verifierAccesFicheClient(Request $request, int $id, int $partenaireId)
    {
        $token = $request->header('X-Fiche-Client-Token');

        if (!$token) {
            throw new HttpResponseException(response()->json([
                'code' => 'PROFIL_ACCES_EXPIRE',
            ], 403));
        }

        $cle = 'fiche_client:' . hash('sha256', $token);

        $autorisation = Cache::store('file')->get($cle);

        if (
            !$autorisation
            || (int) $autorisation['partenaire_id'] !== $partenaireId
            || (int) $autorisation['reservation_id'] !== $id
        ) {
            throw new HttpResponseException(response()->json([
                'code' => 'PROFIL_ACCES_EXPIRE',
            ], 403));
        }

        return $autorisation;
    }
    
    //Afficher la fiche du client
   
    //GET /api/partenaire/demandes/{id}/client
    public function afficherFicheClient(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $reservation = $this->reservationDuPartenaire($id, $user->id);

        $this->verifierAccesFicheClient($request, $id, $user->id);

        $client = DB::table('utilisateurs')
            ->where('id', $reservation->client_id)
            ->select('id', 'surnom')
            ->first();

        $evaluations = DB::table('evaluations')
            ->where('cible_id', $client->id)
            ->where('type_evaluation', 'partenaire_vers_client')
            ->where('visible', true)
            ->whereNotNull('note_personne')
            ->select(
                'note_personne',
                'commentaire',
                'date_reponse'
            )
            ->orderByDesc('date_reponse')
            ->get();

        $moyenne = $evaluations->avg('note_personne');

        return response()->json([
            'client' => [
                'surnom' => $client->surnom,
                'note_moyenne' => $moyenne !== null
                    ? round($moyenne, 2)
                    : null,
                'nombre_avis' => $evaluations->count(),
                'avis' => $evaluations,
            ],
            'message' => $evaluations->isEmpty()
                ? 'Aucun avis'
                : null,
        ]);
    }
    
     // Historique des locations du client
  
    // GET /api/partenaire/demandes/{id}/client/historique
   
    public function historiqueLocationsClient(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $reservation = $this->reservationDuPartenaire($id, $user->id);

        $this->verifierAccesFicheClient($request, $id, $user->id);

        $historique = DB::table('reservations as r')
            ->join('annonces as a', 'r.annonce_id', '=', 'a.id')
            ->join('objets as o', 'a.objet_id', '=', 'o.id')
            ->where('r.client_id', $reservation->client_id)
            ->where('r.statut', 'terminee')
            ->select(
                'r.id as reservation_id',
                'r.date_debut',
                'r.date_fin',
                'o.id as objet_id',
                'o.nom as objet_nom',
                'o.description',
                'o.photo',
                'o.marque',
                'o.modele',
                'o.archive',
                'a.id as annonce_id',
                'a.statut as annonce_statut'
            )
            ->orderByDesc('r.date_fin')
            ->get();

        return response()->json([
            'historique' => $historique,
            'nombre_locations' => $historique->count(),
        ]);
    }
    //pour historque des demndes termine
    // Historique des demandes terminées du partenaire
    //GET /api/partenaire/demandes/{id}
public function historiqueDemandes(Request $request)
{
    // Vérifier que le partenaire est connecté
    $partenaire = $this->partenaireConnecte($request);

    // Récupérer uniquement les demandes terminées
    $demandes = DB::table('reservations as r')
        ->join('annonces as a', 'r.annonce_id', '=', 'a.id')
        ->join('objets as o', 'a.objet_id', '=', 'o.id')
        ->join('utilisateurs as u', 'r.client_id', '=', 'u.id')

        ->where('o.partenaire_id', $partenaire->id)
        ->where('r.statut', 'terminee')

        ->select(
            'r.id',
            'r.date_debut',
            'r.date_fin',
            'r.statut',
            'r.prix_total',
            // Informations sur l'équipement
            'o.id as objet_id',
            'o.nom as nom_objet',
            'o.photo as photo_objet',

            // Informations sur le client
            'u.id as client_id',
            'u.nom as nom_client',
            'u.prenom as prenom_client',
            'u.surnom as surnom_client'
        )

        ->orderByDesc('r.date_fin')
        ->get();

    return response()->json([
        'message' => 'Historique des demandes récupéré avec succès.',
        'total' => $demandes->count(),
        'demandes' => $demandes
    ], 200);
}
}
