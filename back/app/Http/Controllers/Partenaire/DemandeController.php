<?php
namespace App\Http\Controllers\Partenaire;
use App\Http\Controllers\Controller;
use App\Services\Session2faPartenaire;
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
                'o.quantite as stock_total',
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
    private function verifierVerificationExiste(
        $user,
        int $reservationId,
        string $usage
    ): bool
    {
        // Si un code a déjà été utilisé (vérification effectuée) pour cette reservation, on considère que le partenaire est vérifié
        return DB::table('codes_2fa')
            ->where('utilisateur_id', $user->id)
            ->where('reservation_id', $reservationId)
            ->where('usage_code', $usage)
            ->where('utilise', true)
            ->where('expire_at', '>', now())
            ->exists();
    }

    private function envoyerCodeDemande($user, int $reservationId, string $usage)
    {
        // Si une vérification 2FA valide existe déjà pour cette reservation, ne rien faire
        if (
            $usage !== 'session_demande'
            && $this->verifierVerificationExiste($user, $reservationId, $usage)
        ) {
            return; // Déjà vérifié, on n'envoie pas de nouveau code
        }

        // Invalider les anciens codes de cette utilisation (même usage_code)
        DB::table('codes_2fa')
            ->where('utilisateur_id', $user->id)
            ->where('reservation_id', $reservationId)
            ->where('usage_code', $usage)
            ->where('utilise', false)
            ->update(['utilise' => true]);

        // Durée de validité depuis la table parametres
        $minutes = (int) DB::table('parametres')
            ->where('cle', 'duree_validite_code_2fa_min')
            ->value('valeur');

        $minutes = $minutes ?: 2;

        // Générer un code à 6 chiffres
        $code = str_pad((string) random_int(0, 999999),6,'0', STR_PAD_LEFT);

        // Enregistrer uniquement le hash du code
        DB::table('codes_2fa')->insert([
            'utilisateur_id' => $user->id,
            'reservation_id' => $reservationId,
            'usage_code' => $usage,
            'code_hash' => Hash::make($code),
            'expire_at' => now()->addMinutes($minutes),
            'essais' => 0,
            'utilise' => false,
            'created_at' => now(),
        ]);

        // Envoyer le code par email
        Mail::raw(
            "Bonjour {$user->prenom},\n\n"
            . "Votre code de vérification JIR est : {$code}\n"
            . "Il est valable {$minutes} minutes.\n\n"
            . "Ne communiquez ce code à personne.",
            function ($message) use ($user) {
                $message->to($user->email)
                    ->subject('Votre code de vérification JIR');
            }
        );
    }

   // Vérifier un code 2FA

    private function verifierCodeDemande(
        int $userId,
        int $reservationId,
        string $usage,
        string $codeSaisi
    ) {
        return DB::transaction(function () use (
            $userId,
            $reservationId,
            $usage,
            $codeSaisi
        ) {
            $code = DB::table('codes_2fa')
                ->where('utilisateur_id', $userId)
                ->where('reservation_id', $reservationId)
                ->where('usage_code', $usage)
                ->where('utilise', false)
                ->where('expire_at', '>', now())
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if (!$code) {
                return 'expire';
            }

            $essaisMax = (int) DB::table('parametres')
                ->where('cle', 'essais_max_2fa')
                ->value('valeur');

            $essaisMax = $essaisMax ?: 3;

            if ($code->essais >= $essaisMax) {
                return 'limite';
            }

            if (!Hash::check($codeSaisi, $code->code_hash)) {
                $nouveauxEssais = $code->essais + 1;

                DB::table('codes_2fa')
                    ->where('id', $code->id)
                    ->update(['essais' => $nouveauxEssais]);

                return $nouveauxEssais >= $essaisMax
                    ? 'limite'
                    : 'incorrect';
            }

            // Le code ne peut être utilisé qu'une seule fois
            DB::table('codes_2fa')
                ->where('id', $code->id)
                ->update(['utilise' => true]);

            return 'valide';
        });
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
                'r.quantite',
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

        $this->envoyerCodeDemande(
            $user,
            $reservation->id,
            'session_demande'
        );

        return response()->json([
            'message' => 'Un code de confirmation a été envoyé à votre adresse email.'
        ]);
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

        $resultat = $this->verifierCodeDemande(
            $user->id,
            $reservation->id,
            'session_demande',
            $data['code']
        );

        if ($resultat !== 'valide') {
            $codes = [
                'expire' => 'CODE_EXPIRE',
                'incorrect' => 'CODE_INCORRECT',
                'limite' => 'CODE_TENTATIVES_MAX',
            ];

            return response()->json([
                'code' => $codes[$resultat] ?? 'CODE_INCORRECT',
            ], $resultat === 'limite' ? 429 : 422);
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
                ->whereIn('autre.statut', ['confirmee', 'terminee'])
                ->whereDate('autre.date_fin', '>=', now()->toDateString())
                ->exists();

            if ($autreReservationConfirmee) {
                return [
                    'success' => false,
                    'code' => 'OBJET_DEJA_RESERVE',
                ];
            }

            if ((int) $r->quantite > (int) $objet->quantite) {
                return [
                    'success' => false,
                    'code' => 'STOCK_INSUFFISANT',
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
                'message' => 'Votre demande de réservation a été confirmée.',
                'lu' => false,
                'created_at' => now(),
            ]);

            return [
                'success' => true,
                'reservation' => $r,
                'objet' => $objet,
                'annonce' => $annonce,
            ];
        });

        if (!$confirmation['success']) {
            return response()->json([
                'code' => $confirmation['code'] ?? 'DEMANDE_DEJA_TRAITEE',
            ], 422);
        }

        // Envoyer au client le lien de paiement de sa réservation confirmée
        $client = DB::table('utilisateurs')
            ->where('id', $confirmation['reservation']->client_id)
            ->first();

        $r = $confirmation['reservation'];
        $a = $confirmation['annonce'];
        $o = $confirmation['objet'];
        $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://127.0.0.1:5174'), '/');
        $paymentUrl = $frontendUrl . '/dashboard/payments?reservation=' . $r->id;
        // message automatique
        Mail::raw(
            "Bonjour {$client->prenom},\n\n"
            . "Le partenaire a confirmé votre réservation.\n\n"
            . "Référence : RES-{$r->id}\n"
            . "Objet : {$o->nom}\n"
            . "Quantité : {$r->quantite}\n"
            . "Date de début : {$r->date_debut}\n"
            . "Date de fin : {$r->date_fin}\n\n"
            . "Informations du client :\n"
            . "Nom : {$client->nom} {$client->prenom}\n"
            . "Email : {$client->email}\n"
            . "Téléphone : {$client->telephone}\n"
            . "Adresse de livraison : "
            . ($r->adresse_livraison ?? 'Non renseignée')
            . "\n\n"
            . "Pour effectuer votre paiement en ligne, ouvrez ce lien :\n"
            . $paymentUrl . "\n",
            function ($message) use ($client) {
                $message->to($client->email)
                    ->subject('Paiement de votre réservation JIR');
            }
        );

        return response()->json([
            'message' => 'Réservation confirmée avec succès.',
            'reference' => 'RES-' . $id,
            'statut' => 'confirmee',
        ]);
    }

    // Méthode historique conservée (non utilisée par accepterDemande).
    private function traiterConfirmation(int $id, $user)
    {
        $reservation = DB::table('reservations')
            ->where('id', $id)
            ->where('o.partenaire_id', $user->id)
            ->join('annonces as a', 'r.annonce_id', '=', 'a.id')
            ->join('objets as o', 'a.objet_id', '=', 'o.id')
            ->first();

        if (!$reservation || $reservation->statut !== 'en_attente') {
            return response()->json([
                'code' => 'DEMANDE_DEJA_TRAITEE',
            ], 422);
        }

        $annonce = DB::table('annonces')
            ->where('id', $reservation->annonce_id)
            ->first();

        $objet = DB::table('objets')
            ->where('id', $annonce->objet_id)
            ->first();

        // Confirmer la réservation
        DB::table('reservations')
            ->where('id', $id)
            ->update([
                'statut' => 'confirmee',
                'date_confirmation' => now(),
            ]);

        // Notifier le client
        DB::table('notifications')->insert([
            'utilisateur_id' => $reservation->client_id,
            'type' => 'reservation',
            'annonce_id' => $reservation->annonce_id,
            'reservation_id' => $id,
            'message' => 'Votre demande de réservation a été confirmée.',
            'lu' => false,
            'created_at' => now(),
        ]);

        // Envoyer au client le lien de paiement
        $client = DB::table('utilisateurs')
            ->where('id', $reservation->client_id)
            ->first();

        $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://127.0.0.1:5174'), '/');
        $paymentUrl = $frontendUrl . '/dashboard/payments?reservation=' . $id;

        Mail::raw(
            "Bonjour {$client->prenom},\n\n"
            . "Le partenaire a confirmé votre réservation.\n\n"
            . "Référence : RES-{$id}\n"
            . "Objet : {$objet->nom}\n"
            . "Quantité : {$reservation->quantite}\n"
            . "Date de début : {$reservation->date_debut}\n"
            . "Date de fin : {$reservation->date_fin}\n\n"
            . "Pour effectuer votre paiement en ligne, ouvrez ce lien :\n"
            . $paymentUrl . "\n",
            function ($message) use ($client) {
                $message->to($client->email)
                    ->subject('Paiement de votre réservation JIR');
            }
        );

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

        // Vérifier si le 2FA a déjà été validé pour cette demande
        $verifie = DB::table('codes_2fa')
            ->where('utilisateur_id', $user->id)
            ->where('reservation_id', $id)
            ->where('usage_code', 'fiche_client')
            ->where('utilise', true)
            ->where('expire_at', '>', now())
            ->exists();

        if ($verifie) {
            return response()->json([
                'message' => 'La vérification 2FA a déjà été effectuée pour cette demande.'
            ]);
        }

        $this->envoyerCodeDemande(
            $user,
            $reservation->id,
            'fiche_client'
        );

        return response()->json([
            'message' => 'Un code de vérification a été envoyé à votre email.'
        ]);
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

        $resultat = $this->verifierCodeDemande(
            $user->id,
            $reservation->id,
            'fiche_client',
            $data['code']
        );

        if ($resultat !== 'valide') {
            $codes = [
                'expire' => 'CODE_EXPIRE',
                'incorrect' => 'CODE_INCORRECT',
                'limite' => 'CODE_TENTATIVES_MAX',
            ];

            return response()->json([
                'code' => $codes[$resultat] ?? 'CODE_INCORRECT',
            ], $resultat === 'limite' ? 429 : 422);
        }

        // Marquer la vérification comme effectuée
        DB::table('codes_2fa')
            ->where('utilisateur_id', $user->id)
            ->where('reservation_id', $id)
            ->where('usage_code', 'fiche_client')
            ->where('utilise', false)
            ->update(['utilise' => true]);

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
            || $autorisation['partenaire_id'] !== $partenaireId
            || $autorisation['reservation_id'] !== $id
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

        if (!app(Session2faPartenaire::class)->estVerifiee($request)) {
            // Si non vérifié, on renvoie une erreur demandant la vérification
            return response()->json([
                'code' => 'VERIFICATION_NECESSAIRE',
                'message' => 'Veuillez d\'abord effectuer la vérification 2FA en ouvrant la demande.'
            ], 403);
        }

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
            'r.quantite',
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
