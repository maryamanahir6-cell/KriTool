<?php
namespace App\Http\Controllers\Partenaire;
use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class PaiementPremiumController extends Controller
{
    /**
     * Vérifier le partenaire connecté.
     */
    private function partenaire(Request $request): int
    {
        $user = $request->user();

        abort_unless(
            $user &&
            $user->role === 'partenaire' &&
            $user->statut_compte !== 'suspendu',
            403
        );

        return (int) $user->id;
    }

    /**
     * Récupérer les informations d'une demande Premium.
     */
    private function resume(int $id, int $partenaire)
    {
        $ligne = DB::table('demandes_premium as d')
            ->join('annonces as a', 'a.id', '=', 'd.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('forfaits_premium as f', 'f.id', '=', 'd.forfait_id')
            ->where('d.id', $id)
            ->where('d.partenaire_id', $partenaire)
            ->where('o.partenaire_id', $partenaire)
            ->select(
                'd.id',
                'd.annonce_id',
                'd.reference',
                'o.nom',
                'f.duree_semaines',
                'd.montant',
                'd.statut_demande',
                'd.statut_paiement',
                'd.reference_paiement'
            )
            ->first();

        abort_unless($ligne, 404);

        $ligne->id = (int) $ligne->id;
        $ligne->annonce_id = (int) $ligne->annonce_id;

        return $ligne;
    }

    /**
     * Afficher les informations du paiement Premium.
     */
    public function afficher(Request $request, int $id)
    {
        $partenaire = $this->partenaire($request);

        return response()->json([
            'data' => $this->resume($id, $partenaire),
            'simulation' => config('services.premium.simulation') === true,
        ]);
    }

    public function payer(Request $request, int $id)
    {
        if (config('services.premium.simulation') === true) {
            return $this->confirmer($request, $id);
        }

        return $this->creerSession($request, $id);
    }

    /**
     * Confirmer un paiement Premium simulé.
     */
    private function confirmer(Request $request, int $id)
    {
        $partenaire = $this->partenaire($request);

        $request->validate([
            'scenario' => [
                'required',
                'in:carte_test_acceptee'
            ]
        ]);

        $resultat = DB::transaction(function () use ($id, $partenaire) {

            // 1. Récupérer et verrouiller la demande Premium.
            $demande = DB::table('demandes_premium')
                ->where('id', $id)
                ->where('partenaire_id', $partenaire)
                ->lockForUpdate()
                ->first();

            abort_unless($demande, 404);

            // 2. Vérifier que l'annonce appartient au partenaire.
            $annonce = DB::table('annonces as a')
                ->join('objets as o', 'o.id', '=', 'a.objet_id')
                ->where('a.id', $demande->annonce_id)
                ->where('o.partenaire_id', $partenaire)
                ->select('a.*')
                ->lockForUpdate()
                ->first();

            abort_unless($annonce, 404);

            // 3. Éviter un deuxième paiement pour une demande déjà payée.
            if ($demande->statut_paiement === 'confirme') {
                return $this->resume($id, $partenaire);
            }

            // 4. Vérifier les conditions du paiement.
            abort_unless(
                $annonce->statut === 'active' &&
                $demande->statut_demande === 'acceptee' &&
                in_array(
                    $demande->statut_paiement,
                    ['en_attente', 'autorise'],
                    true
                ),
                409
            );

            abort_if($demande->charipay_session_id ?? null, 409, 'Une session ChariPay est déjà associée à cette demande.');

            // 5. Récupérer la durée du forfait.
            $semaines = (int) DB::table('forfaits_premium')
                ->where('id', $demande->forfait_id)
                ->value('duree_semaines');

            abort_unless(
                $semaines > 0 && (float) $demande->montant > 0,
                422
            );

            // 6. Préparer les informations du paiement.
            $date = now();

            $reference = 'SIM-' . Str::upper(Str::random(12));

            // 7. Enregistrer le paiement dans la table paiements.
            $paiementExistant = DB::table('paiements')
                ->where('demande_premium_id', $id)
                ->lockForUpdate()
                ->first();

            $donneesPaiement = [
                'reservation_id' => null,
                'demande_premium_id' => $id,
                'type_paiement' => 'premium',
                'montant' => $demande->montant,
                'statut' => 'confirme',
                'reference_transaction' => $reference,
                'date_paiement' => $date,
                'updated_at' => $date,
            ];

            if ($paiementExistant) {

                // Réutiliser la ligne existante pour éviter les doublons.
                DB::table('paiements')
                    ->where('id', $paiementExistant->id)
                    ->update($donneesPaiement);

            } else {

                // Créer une nouvelle ligne de paiement.
                $donneesPaiement['created_at'] = $date;

                DB::table('paiements')->insert($donneesPaiement);
            }

            // 8. Calculer la période Premium.
            $fin = $annonce->premium_fin
                ? Carbon::parse($annonce->premium_fin)
                : null;

            $prolonger = $fin && $fin->gt($date);

            $nouvelleFin = ($prolonger
                ? $fin->copy()
                : $date->copy()
            )->addWeeks($semaines);

            // 9. Activer ou prolonger le Premium de l'annonce.
            DB::table('annonces')
                ->where('id', $annonce->id)
                ->update([
                    'premium_debut' => $prolonger
                        ? ($annonce->premium_debut ?? $date)
                        : $date,

                    'premium_fin' => $nouvelleFin,
                ]);

            // 10. Mettre à jour la demande Premium.
            DB::table('demandes_premium')
                ->where('id', $id)
                ->update([
                    'statut_paiement' => 'confirme',
                    'date_paiement' => $date,
                    'reference_paiement' => $reference,
                    'updated_at' => $date,
                ]);

            // 11. Retourner le résumé actualisé.
            return $this->resume($id, $partenaire);

        }, 3);

        return response()->json([
            'message' => 'Paiement Premium enregistré avec succès.',
            'data' => $resultat
        ]);
    }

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

    private function creerSession(Request $request, int $id)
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
