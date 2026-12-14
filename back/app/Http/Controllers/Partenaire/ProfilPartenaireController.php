<?php
namespace App\Http\Controllers\Partenaire;
use App\Http\Controllers\Controller;
use App\Services\Session2faPartenaire;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Log;

class ProfilPartenaireController extends Controller
{
    //verifier le partanire connecter
 private function partenaireConnecte(Request $request)
    {
        $user = $request->user();

        abort_if(!$user || $user->role !== 'partenaire', 403,
            'Accès réservé aux partenaires.');

        return $user;

    }
//envoyer le code
 //Envoyer le code de vérification
    public function envoyerCode(Request $request)
    {
        $partenaire = $this->partenaireConnecte($request);

        if (app(Session2faPartenaire::class)->estVerifiee($request)) {
            return response()->json([
                'message' => 'La vérification 2FA de votre session est déjà effectuée.',
            ]);
        }

        // Invalider les anciens codes de la session partenaire
        DB::table('codes_2fa')
            ->where('utilisateur_id', $partenaire->id)
            ->where('reservation_id', null)
            ->where('usage_code', 'session_demande')
            ->where('utilise', 0)
            ->update(['utilise' => 1]);

        // Durée de validité du code
        $duree = DB::table('parametres')
            ->where('cle', 'duree_validite_code_2fa_min')
            ->value('valeur') ?? 2;

        // Générer un code à 6 chiffres
        $code = (string) random_int(100000, 999999);

        // Enregistrer le code sous forme chiffrée
        DB::table('codes_2fa')->insert([
            'utilisateur_id' => $partenaire->id,
            'reservation_id' => null,
            'usage_code' => 'session_demande',
            'code_hash' => Hash::make($code),
            'expire_at' => now()->addMinutes((int) $duree),
            'essais' => 0,
            'utilise' => 0,
            'created_at' => now()
        ]);

        // Envoyer le code par e-mail
        try {
            Mail::raw(
                "Votre code de vérification pour consulter votre profil partenaire est : $code\nCe code expire dans $duree minutes.",
                function ($message) use ($partenaire) {
                    $message->to($partenaire->email)
                        ->subject('Vérification de votre profil partenaire');
                }
            );
        } catch (\Throwable $e) {
            Log::error('Erreur envoi code 2FA profil partenaire', [
                'exception' => get_class($e),
                'message' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'user_id' => optional($partenaire)->id,
                'trace' => $e->getTraceAsString(),
            ]);

            // Invalider le code si l'envoi échoue
            DB::table('codes_2fa')
                ->where('utilisateur_id', $partenaire->id)
                ->where('usage_code', 'session_demande')
                ->where('utilise', 0)
                ->update(['utilise' => 1]);

            return response()->json([
                'code' => 'SERVICE_INDISPONIBLE',
            ], 500);
        }

        return response()->json([
            'message' => 'Le code de vérification a été envoyé à votre adresse e-mail.',
            'email' => $partenaire->email,
            'duree_validite_minutes' => (int) $duree
        ], 200);
    }
    //verifier le code
    public function verifierCode(Request $request)
    {
        $partenaire = $this->partenaireConnecte($request);

        $data = $request->validate([
            'code' => 'required|string|digits:6'
        ]);

     $maxEssais = DB::table('parametres')
            ->where('cle', 'nombre_max_essais_code_2fa')
            ->value('valeur') ?? 3;

        // Générer un jeton temporaire d'accès au profil
        $token = Str::random(64);    
        $resultat = DB::transaction(function () use (
            $partenaire, $data, $maxEssais
        ) {
            $verification = DB::table('codes_2fa')
                ->where('utilisateur_id', $partenaire->id)
                ->where('reservation_id', null)
                ->where('usage_code', 'session_demande')
                ->where('utilise', 0)
                ->orderByDesc('id')
                ->lockForUpdate()
                ->first();

            if (!$verification) {
                return 'introuvable';
            }

            if (now()->greaterThanOrEqualTo($verification->expire_at)) {
                DB::table('codes_2fa')
                    ->where('id', $verification->id)
                    ->update(['utilise' => 1]);

                return 'expire';
            }

            if ($verification->essais >= (int) $maxEssais) {
                DB::table('codes_2fa')
                    ->where('id', $verification->id)
                    ->update(['utilise' => 1]);

                return 'limite';
            }

            // Vérifier le code saisi
            if (!Hash::check($data['code'], $verification->code_hash)) {
                $nouveauxEssais = $verification->essais + 1;

                DB::table('codes_2fa')
                    ->where('id', $verification->id)
                    ->update([
                        'essais' => $nouveauxEssais,
                        'utilise' => $nouveauxEssais >= (int) $maxEssais ? 1 : 0
                    ]);

                return 'incorrect';
            }

    
    // Consommer le code après validation
            DB::table('codes_2fa')
                ->where('id', $verification->id)
                ->update(['utilise' => 1]);

            return 'valide';
        });

        if ($resultat !== 'valide') {
            $codes = [
                'introuvable' => 'CODE_EXPIRE',
                'expire' => 'CODE_EXPIRE',
                'limite' => 'CODE_TENTATIVES_MAX',
                'incorrect' => 'CODE_INCORRECT',
            ];

            return response()->json([
                'code' => $codes[$resultat] ?? 'CODE_INCORRECT',
            ], $resultat === 'limite' ? 429 : 422);
        }
        app(Session2faPartenaire::class)->verifier($request);

        // Autorisation temporaire pendant 2 minutes
        Cache::store('file')->put(
            'profil_partenaire_' . $partenaire->id,
            $token,
            now()->addMinutes(2)
        );

        return response()->json([
            'message' => 'Code vérifié avec succès.',
            'profil_token' => $token,
            'duree_acces_minutes' => 2
        ], 200);
    }

    public function verification2faStatut(Request $request)
    {
        $this->partenaireConnecte($request);

        return response()->json([
            'verifie' => app(Session2faPartenaire::class)
                ->estVerifiee($request),
        ]);
    }

    public function autoriser(Request $request)
    {
        $partenaire = $this->partenaireConnecte($request);

        if (!app(Session2faPartenaire::class)->estVerifiee($request)) {
            return response()->json([
                'code' => 'VERIFICATION_NECESSAIRE',
            ], 403);
        }

        $token = Str::random(64);

        Cache::store('file')->put(
            'profil_partenaire_' . $partenaire->id,
            $token,
            now()->addMinutes(2)
        );

        return response()->json([
            'profil_token' => $token,
            'duree_acces_minutes' => 2,
        ]);
    }
    //afficher le profil
     public function afficherProfil(Request $request)
    {
        $partenaire = $this->partenaireConnecte($request);

        // Vérifier le jeton temporaire
        $token = $request->header('X-Profil-Token');

        $tokenEnregistre = Cache::store('file')->get(
            'profil_partenaire_' . $partenaire->id
        );

        if (
            !$token ||
            !$tokenEnregistre ||
            !hash_equals($tokenEnregistre, $token)
        ) {
            return response()->json([
                'code' => 'PROFIL_ACCES_EXPIRE',
            ], 403);
        }

        // Informations du partenaire connecté
        $profil = DB::table('utilisateurs')
            ->where('id', $partenaire->id)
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

        // Récupérer uniquement les avis publiés reçus par le partenaire
        $avis = DB::table('evaluations as e')
            ->join('utilisateurs as u', 'e.auteur_id', '=', 'u.id')
            ->where('e.cible_id', $partenaire->id)
            ->where('e.type_evaluation', 'client_vers_partenaire')
            ->where('e.visible', 1)
            ->whereNotNull('e.note_personne')
            ->select(
                'u.surnom as client_surnom',
                'e.note_personne as note',
                'e.commentaire',
                'e.date_reponse as date_publication'
            )
            ->orderByDesc('e.date_reponse')
            ->get();

        // Calcul de la moyenne sur les avis publiés
        $statistiques = DB::table('evaluations')
            ->where('cible_id', $partenaire->id)
            ->where('type_evaluation', 'client_vers_partenaire')
            ->where('visible', 1)
            ->whereNotNull('note_personne')
            ->selectRaw('AVG(note_personne) as moyenne, COUNT(*) as nombre')
            ->first();

        return response()->json([
            'message' => 'Profil partenaire récupéré avec succès.',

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
                'date_inscription' => $profil->created_at
            ],

            'evaluation' => [
                'note_moyenne' => round((float) $statistiques->moyenne, 2),
                'nombre_avis' => (int) $statistiques->nombre,
                'avis' => $avis
            ]
        ], 200);
    }
}
