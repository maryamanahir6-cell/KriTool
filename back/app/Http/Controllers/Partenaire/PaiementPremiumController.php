<?php

namespace App\Http\Controllers\Partenaire;

use App\Http\Controllers\Controller;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class PaiementPremiumController extends Controller
{
    /**
     * Prépare le téléphone du partenaire pour le champ config.customer.phone.
     */
    private function telephonePourChariPay(?string $valeur): string
    {
        $telephone = trim((string) $valeur);

        abort_if(
            $telephone === '',
            422,
            'Le numéro de téléphone du partenaire est manquant.'
        );

        // Exemple : "06 12 34 56 78" devient "0612345678".
        $telephone = preg_replace('/[\s().-]+/u', '', $telephone) ?? '';

        // Exemple : "00212612345678" devient "+212612345678".
        if (str_starts_with($telephone, '00')) {
            $telephone = '+' . substr($telephone, 2);
        }

        if (preg_match('/^0[5-7][0-9]{8}$/', $telephone) === 1) {
            // Format marocain local : 0612345678.
            $telephone = '+212' . substr($telephone, 1);
        } elseif (preg_match('/^212[5-7][0-9]{8}$/', $telephone) === 1) {
            // Indicatif marocain déjà présent, mais sans le signe +.
            $telephone = '+' . $telephone;
        }

        abort_unless(
            preg_match('/^\+[1-9][0-9]{1,14}$/', $telephone) === 1,
            422,
            'Le numéro de téléphone doit être au format international, par exemple +212612345678.'
        );

        return $telephone;
    }

    public function creerSession(Request $request, int $id)
    {
        $user = $request->user();

        abort_unless(
            $user
                && $user->role === 'partenaire'
                && $user->statut_compte !== 'suspendu',
            403,
            'Accès réservé aux partenaires actifs.'
        );

        $demande = DB::table('demandes_premium')
            ->where('id', $id)
            ->where('partenaire_id', $user->id)
            ->first();

        abort_unless($demande, 404, 'Demande Premium introuvable.');

        abort_unless(
            $demande->statut_demande === 'acceptee'
                && in_array($demande->statut_paiement, ['en_attente', 'autorise'], true),
            409,
            'Cette demande ne peut plus être payée.'
        );

        $montant = (float) $demande->montant;

        abort_unless(
            $montant > 0,
            422,
            'Le montant enregistré est invalide.'
        );

        $telephone = $this->telephonePourChariPay($user->telephone);
        $key = trim((string) config('charipay.sandbox_key'));

        abort_unless(
            str_starts_with($key, 'chari_sk_test_'),
            503,
            'La clé Sandbox ChariPay doit être configurée côté Laravel.'
        );

        $externalId = 'kritool-premium-' . $demande->reference;

        $config = [
            'customer' => [
                'email'     => $user->email,
                'firstName' => $user->prenom,
                'lastName'  => $user->nom,
                'phone'     => $telephone,
            ],
        ];

        $retour = config('charipay.return_url');

        if ($retour) {
            $config['urls'] = [
                'accept'  => $retour,
                'decline' => $retour,
            ];
        }

        try {
            $resultat = Http::asJson()
                ->acceptJson()
                ->withoutRedirecting()
                ->connectTimeout(5)
                ->timeout(15)
                ->withHeaders([
                    'X-CHARI-PAY-API-KEY' => $key,
                    'Idempotency-Key'     => $externalId,
                ])
                ->post('https://api-psp.charipay.ma/v1/payment-sessions', [
                    'amount'     => $montant,
                    'orderId'    => $demande->reference,
                    'externalId' => $externalId,
                    'singleUse'  => true,
                    'config'     => $config,
                ]);
        } catch (ConnectionException $e) {
            abort(503, 'ChariPay est temporairement injoignable. Réessayez.');
        }

        if (!$resultat->successful()) {
            if (app()->environment('local')) {
                $reponse = $resultat->json();

                Log::warning('ChariPay : création de session refusée', [
                    'demande_id' => $id,
                    'http'       => $resultat->status(),
                    'code'       => data_get($reponse, 'error.code')
                        ?? data_get($reponse, 'code'),
                    'message'    => data_get($reponse, 'error.message')
                        ?? data_get($reponse, 'message')
                        ?? data_get($reponse, 'detail'),
                    'erreurs'    => data_get($reponse, 'error.details')
                        ?? data_get($reponse, 'errors')
                        ?? data_get($reponse, 'violations'),
                    'correlation_id' => data_get($reponse, 'correlationId'),
                ]);
            }

            Log::error('ChariPay : création de session refusée', [
                'demande_id' => $id,
                'http_status' => $resultat->status(),
            ]);

            abort(
                502,
                'Le service de paiement est temporairement indisponible.'
            );
        }

        $session = $resultat->json('sessionId');
        $url = $resultat->json('checkoutUrl');

        abort_unless(
            is_string($session)
                && $session !== ''
                && is_string($url)
                && filter_var($url, FILTER_VALIDATE_URL)
                && parse_url($url, PHP_URL_SCHEME) === 'https',
            502,
            'La réponse de session ChariPay est incomplète.'
        );

        // Revérifier la demande avant d’y associer la session.
        DB::transaction(function () use ($id, $user, $session) {
            $ligne = DB::table('demandes_premium')
                ->where('id', $id)
                ->where('partenaire_id', $user->id)
                ->lockForUpdate()
                ->first();

            abort_unless(
                $ligne
                    && $ligne->statut_demande === 'acceptee'
                    && in_array($ligne->statut_paiement, ['en_attente', 'autorise'], true),
                409,
                'Le statut de la demande a changé. Rouvrez son dossier.'
            );

            abort_if(
                $ligne->charipay_session_id
                    && $ligne->charipay_session_id !== $session,
                409,
                'Une autre session est déjà associée à cette demande.'
            );

            DB::table('demandes_premium')
                ->where('id', $id)
                ->update(['charipay_session_id' => $session]);
        });

        return response()->json(['checkoutUrl' => $url]);
    }
}