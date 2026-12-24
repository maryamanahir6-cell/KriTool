<?php
namespace App\Http\Controllers\Partenaire;
use App\Http\Controllers\Controller;
use App\Services\ClotureLocations;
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

    private function partenaireConnecte(Request $request)
    {
        $user = $request->user();

        abort_if(!$user || $user->role !== 'partenaire', 403,
            'Accès réservé aux partenaires.');

        return $user;
    }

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
                'o.photo as photo_objet',
                'o.nom as objet_nom',
                'o.partenaire_id'
            )
            ->first();

        abort_if(!$reservation, 404, 'Demande introuvable.');

        return $reservation;
    }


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

    //expirer la demande retart  recupere seleument la reservation statut en attent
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
    //envoyer le code de la demande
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



    public function listerDemandes(Request $request, ClotureLocations $cloture)
    {
        $user = $this->partenaireConnecte($request);


        $cloture->pourPartenaire($user->id);
        $this->expirerDemandesEnRetard((int) $user->id);

        $demandes = DB::table('reservations as r')
            ->join('annonces as a', 'r.annonce_id', '=', 'a.id')
            ->join('objets as o', 'a.objet_id', '=', 'o.id')
            ->join('utilisateurs as c', 'r.client_id', '=', 'c.id')
            ->where('o.partenaire_id', $user->id)
            ->whereNotIn('r.statut', ['annulee', 'expiree', 'terminee'])
            ->select(
                'r.id',
                'r.annonce_id',
                'r.date_debut',
                'r.date_fin',
                'r.statut',
                'r.created_at',
                DB::raw('ROUND(COALESCE(r.prix_total, 0) + COALESCE(r.frais_livraison, 0) + COALESCE(r.caution_montant, 0), 2) as total_a_payer'),
                'o.nom as objet_nom',
                'o.photo as photo_objet',
                'c.surnom as client_surnom'
            )
            ->orderByDesc('r.created_at')
            ->get()
            ->map(function ($demande) {
                //le temps restant 
                $dateLimite = Carbon::parse($demande->created_at)->addHours(24);
                $demande->date_limite_reponse = $dateLimite->toDateTimeString();
                $demande->temps_restant_secondes = max(0, now()->diffInSeconds($dateLimite, false));
                return $demande;
            });

        return response()->json($demandes);
    }

    //pour verifier la session si on a une session en cours on va pas 
    public function verification2faStatut(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);
        $reservation = $this->reservationDuPartenaire($id, $user->id);

        $verifie = app(Session2faPartenaire::class)
            ->estVerifiee($request);

        return response()->json([
            'verifie' => $verifie,
            'reservation_id' => $id   //true or false et id de reservation 
        ]);
    }

    //pour voir les detaille de la demnde
    public function afficherDossier(Request $request, int $id, ClotureLocations $cloture)
    {
        $user = $this->partenaireConnecte($request);
        $cloture->pourPartenaire($user->id);

        $reservation = $this->reservationDuPartenaire($id, $user->id);
        $reservation->total_a_payer = round((float) $reservation->prix_total
            + (float) $reservation->frais_livraison
            + (float) $reservation->caution_montant, 2);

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

   //pour envoyer le code 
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
    //accepter la demande
    public function accepterDemande(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);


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
            //exisatnce de l'annoce
            $annonce = DB::table('annonces')
                ->where('id', $r->annonce_id)
                ->lockForUpdate()
                ->first();
            //on verifier l'anonce 
            if (!$annonce) {
                return [
                    'success' => false,
                    'message' => 'Annonce introuvable.'
                ];
            }
             //on verifier existance de l'objet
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
            //on chnage le staut
            DB::table('reservations')
                ->where('id', $id)
                ->update([
                    'statut' => 'confirmee',
                    'date_confirmation' => now(),
                ]);

            //votre reservation ete conf
            DB::table('notifications')->insert([
                'utilisateur_id' => $r->client_id,
                'type' => 'reservation',
                'annonce_id' => $r->annonce_id,
                'reservation_id' => $r->id,
                'action' => ($r->mode_paiement ?? null) === 'main' ? 'reservation_confirmee_main' : 'payer_reservation',
                'message' => mb_substr("Votre réservation de {$objet->nom} a été acceptée. " . (($r->mode_paiement ?? null) === 'main'
                    ? 'Contactez le partenaire pour le paiement en main propre.'
                    : 'Vous pouvez maintenant la payer.'), 0, 255),
                'lu' => false,
                'created_at' => now(),
            ]);

            DB::table('emails_confirmation_reservation')->insert([
                'reservation_id' => $id,
                'partenaire_en_attente' => true,
            ]);
                //apres la commit en envoi email
            DB::afterCommit(fn () => app(ConfirmationReservation::class)->envoyer($id));

            return ['success' => true];
        }, 3);
        
        if (!$confirmation['success']) {
            return response()->json([
                'code' => $confirmation['code'] ?? 'DEMANDE_DEJA_TRAITEE',
            ], 422);
        }
        //resrvation confirme 
        return response()->json([
            'message' => 'Réservation confirmée avec succès.',
            'reference' => 'RES-' . $id,
            'statut' => 'confirmee',
        ]);
    }
    //si en refuse en envoi le motif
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
        //si la demnde expire 
        if ($this->verifierEtExpirerDemande($id)) {
            return response()->json(['code' => 'DEMANDE_EXPIREE'], 422);
        }
        //si le stut est differnte de en_attnete don c deja traiter
        if ($reservation->statut !== 'en_attente') {
            return response()->json([
                'code' => 'DEMANDE_DEJA_TRAITEE',
            ], 422);
        }
        //en veifier le session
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
             //on envoi emeil si la demande expirer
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
            //on change dans la bd  en rend le statut refus
            DB::table('reservations')
                ->where('id', $id)
                ->update([
                    'statut' => 'refusee',
                    'motif_refus' => trim($data['motif_refus']),
                ]);
            //en envoi notification 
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
        //le demande a eter refuse
        return response()->json([
            'message' => 'Demande refusée avec succès.'
        ]);
    }
    //pour envoyer le code 2FA
    public function envoyerCodeFicheClient(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $reservation = $this->reservationDuPartenaire($id, $user->id);

        $horloge = $this->envoyerCodeDemande($user, $reservation->id, 'fiche_client');

        return response()->json(['message' => 'Un code a été envoyé à votre adresse e-mail.'] + $horloge);
    }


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


        $token = Str::random(60);

        Cache::store('file')->put(
            'fiche_client:' . hash('sha256', $token),
            [
                'partenaire_id' => $user->id,
                'reservation_id' => $reservation->id,
            ],
            now()->addMinutes(2) //deux minutes avant expiration de la demande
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
    //pour afficher affiche de client
    public function afficherFicheClient(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $reservation = $this->reservationDuPartenaire($id, $user->id);

        $this->verifierAccesFicheClient($request, $id, $user->id);

        $client = DB::table('utilisateurs')
            ->where('id', $reservation->client_id)
            ->select('id', 'surnom')
            ->first();
        //avis  et commentaire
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

     //historique de location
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
    //historique de demnde

public function historiqueDemandes(Request $request, ClotureLocations $cloture)
{

    $partenaire = $this->partenaireConnecte($request);
    $cloture->pourPartenaire($partenaire->id);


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

            'o.id as objet_id',
            'o.nom as nom_objet',
            'o.photo as photo_objet',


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
