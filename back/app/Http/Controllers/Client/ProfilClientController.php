<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Services\Session2faClient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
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

        DB::table('codes_2fa')
            ->where('utilisateur_id', $client->id)
            ->whereNull('reservation_id')
            ->where('usage_code', self::USAGE_CODE)
            ->where('utilise', 0)
            ->update(['utilise' => 1]);

        $duree = (int) (DB::table('parametres')
            ->where('cle', 'duree_validite_code_2fa_min')
            ->value('valeur') ?? 2);
        $code = (string) random_int(100000, 999999);

        DB::table('codes_2fa')->insert([
            'utilisateur_id' => $client->id,
            'reservation_id' => null,
            'usage_code' => self::USAGE_CODE,
            'code_hash' => Hash::make($code),
            'expire_at' => now()->addMinutes($duree),
            'essais' => 0,
            'utilise' => 0,
            'created_at' => now(),
        ]);

        try {
            Mail::raw(
                "Votre code de vérification pour consulter votre profil client est : $code\nCe code expire dans $duree minutes.",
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

            DB::table('codes_2fa')
                ->where('utilisateur_id', $client->id)
                ->where('usage_code', self::USAGE_CODE)
                ->where('utilise', 0)
                ->update(['utilise' => 1]);

            return response()->json([
                'code' => 'SERVICE_INDISPONIBLE',
            ], 500);
        }

        return response()->json([
            'message' => 'Le code de vérification a été envoyé à votre adresse e-mail.',
            'email' => $client->email,
            'duree_validite_minutes' => $duree,
        ]);
    }

    public function verifierCode(Request $request)
    {
        $client = $this->clientConnecte($request);
        $data = $request->validate([
            'code' => 'required|string|digits:6',
        ]);
        $maxEssais = (int) (DB::table('parametres')
            ->where('cle', 'nombre_max_essais_code_2fa')
            ->value('valeur') ?? 3);

        $resultat = DB::transaction(function () use ($client, $data, $maxEssais) {
            $verification = DB::table('codes_2fa')
                ->where('utilisateur_id', $client->id)
                ->whereNull('reservation_id')
                ->where('usage_code', self::USAGE_CODE)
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

            if ($verification->essais >= $maxEssais) {
                DB::table('codes_2fa')
                    ->where('id', $verification->id)
                    ->update(['utilise' => 1]);

                return 'limite';
            }

            if (!Hash::check($data['code'], $verification->code_hash)) {
                $nouveauxEssais = $verification->essais + 1;

                DB::table('codes_2fa')
                    ->where('id', $verification->id)
                    ->update([
                        'essais' => $nouveauxEssais,
                        'utilise' => $nouveauxEssais >= $maxEssais ? 1 : 0,
                    ]);

                return 'incorrect';
            }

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
