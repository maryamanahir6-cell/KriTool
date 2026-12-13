<?php
namespace App\Http\Controllers\Partenaire;
use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PaiementPremiumController extends Controller
{
    /**
     * Vérifier le partenaire connecté.
     */
    private function partenaire(Request $request): int
    {
        abort_unless(config('services.premium.simulation') === true, 404);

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
            'data' => $this->resume($id, $partenaire)
        ]);
    }

    /**
     * Confirmer un paiement Premium simulé.
     */
    public function confirmer(Request $request, int $id)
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
}
