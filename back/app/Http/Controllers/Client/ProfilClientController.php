<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Services\CodeParEmail;
use App\Services\Session2faClient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Throwable;

class ProfilClientController extends Controller
{
    private const USAGE_CODE = 'profil_client';

    private function clientConnecte(Request $request)
    {
        $client = $request->user();

        abort_if(
            !$client || !$client->hasActiveRole('client'),
            403,
            'Accès réservé aux clients.'
        );

        return $client;
    }

    public function verification2faStatut(Request $request)
    {
        $this->clientConnecte($request);

        return response()->json([
            'verifie' => app(Session2faClient::class)->estVerifiee($request),
        ]);
    }

    public function envoyerCode(Request $request)
    {
        $client = $this->clientConnecte($request);

        if (app(Session2faClient::class)->estVerifiee($request)) {
            return response()->json([
                'message' => 'La vérification 2FA de votre session est déjà effectuée.',
            ]);
        }

        [$code, $expiration, $idCode] = CodeParEmail::generer($client->id, null, self::USAGE_CODE);
        $secondes = CodeParEmail::DUREE_SECONDES;

        try {
            Mail::raw(
                "Votre code de vérification pour consulter votre profil client est : $code\nCe code expire dans $secondes secondes.",
                function ($message) use ($client) {
                    $message->to($client->email)
                        ->subject('Vérification de votre profil client');
                }
            );
        } catch (Throwable $exception) {
            Log::error('Erreur envoi code 2FA profil client', [
                'exception' => get_class($exception),
                'message' => $exception->getMessage(),
                'user_id' => $client->id,
            ]);

            DB::table('codes_2fa')->where('id', $idCode)->update(['utilise' => 1]);

            return response()->json([
                'code' => 'SERVICE_INDISPONIBLE',
            ], 500);
        }

        return response()->json([
            'message' => 'Le code de vérification a été envoyé à votre adresse e-mail.',
            'email' => $client->email,
        ] + CodeParEmail::horloge($expiration));
    }

    public function verifierCode(Request $request)
    {
        $client = $this->clientConnecte($request);
        $data = $request->validate([
            'code' => 'required|string|digits:6',
        ]);
        $resultat = CodeParEmail::verifier($client->id, null, self::USAGE_CODE, $data['code']);
        if ($resultat !== []) {
            return response()->json($resultat, $resultat['code'] === 'CODE_TENTATIVES_MAX' ? 429 : 422);
        }

        app(Session2faClient::class)->verifier($request);

        return response()->json([
            'message' => 'Code vérifié avec succès.',
            'profil_token' => $this->creerJetonProfil($client->id),
            'duree_acces_minutes' => 2,
        ]);
    }

    public function autoriser(Request $request)
    {
        $client = $this->clientConnecte($request);

        if (!app(Session2faClient::class)->estVerifiee($request)) {
            return response()->json([
                'code' => 'VERIFICATION_NECESSAIRE',
            ], 403);
        }

        return response()->json([
            'profil_token' => $this->creerJetonProfil($client->id),
            'duree_acces_minutes' => 2,
        ]);
    }

    private function creerJetonProfil(int $clientId): string
    {
        $token = Str::random(64);

        Cache::store('file')->put(
            'profil_client_' . $clientId,
            $token,
            now()->addMinutes(2)
        );

        return $token;
    }
}
