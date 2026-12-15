<?php
namespace App\Http\Controllers\Partenaire;
use App\Http\Controllers\Controller;
use App\Services\CodeParEmail;
use App\Services\Session2faPartenaire;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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

        [$code, $expiration, $idCode] = CodeParEmail::generer($partenaire->id, null, 'session_demande');
        $secondes = CodeParEmail::DUREE_SECONDES;

        // Envoyer le code par e-mail
        try {
            Mail::raw(
                "Votre code de vérification pour consulter votre profil partenaire est : $code\nCe code expire dans $secondes secondes.",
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

            DB::table('codes_2fa')->where('id', $idCode)->update(['utilise' => 1]);

            return response()->json([
                'code' => 'SERVICE_INDISPONIBLE',
            ], 500);
        }

        return response()->json([
            'message' => 'Le code de vérification a été envoyé à votre adresse e-mail.',
            'email' => $partenaire->email,
        ] + CodeParEmail::horloge($expiration), 200);
    }
    //verifier le code
    public function verifierCode(Request $request)
    {
        $partenaire = $this->partenaireConnecte($request);

        $data = $request->validate([
            'code' => 'required|string|digits:6'
        ]);

        $resultat = CodeParEmail::verifier($partenaire->id, null, 'session_demande', $data['code']);
        if ($resultat !== []) {
            return response()->json($resultat, $resultat['code'] === 'CODE_TENTATIVES_MAX' ? 429 : 422);
        }

        $token = Str::random(64);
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
