<?php
namespace App\Http\Controllers\Admin;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class RevenusAdminController extends Controller
{
    // Vérifier que l'utilisateur connecté est un admin
    private function adminConnecte(Request $request)
    {
        $user = $request->user();

        abort_if(
            !$user || $user->role !== 'admin',
            403,
            'Accès réservé à l administrateur.'
        );

        return $user;
    }

    // Construire la requête des paiements confirmés
    private function requeteRevenus(Request $request)
    {
        $this->adminConnecte($request);

        $request->validate([
            'filtre' => 'sometimes|in:aujourd_hui,personnalise',
            'date_debut' => 'required_if:filtre,personnalise|nullable|date',
            'date_fin' => 'required_if:filtre,personnalise|nullable|date|after_or_equal:date_debut',
        ]);

        $filtre = $request->input('filtre', 'aujourd_hui');

        $query = DB::table('paiements as p')
            ->leftJoin('reservations as r', 'r.id', '=', 'p.reservation_id')
            ->where('p.statut', 'confirme')
            ->whereNotNull('p.date_paiement');

        if ($filtre === 'aujourd_hui') {

            $query->whereDate('p.date_paiement', today());

        } else {

            $debut = Carbon::parse($request->date_debut)->startOfDay();
            $fin = Carbon::parse($request->date_fin)->endOfDay();

            $query->whereBetween('p.date_paiement', [$debut, $fin]);
        }

        return $query;
    }

    // Montant de référence selon le type de paiement
    private function montantReference()
    {
        return "
            CASE
                WHEN p.type_paiement = 'location'
                THEN COALESCE(r.prix_total, p.montant)
                WHEN p.type_paiement = 'premium'
                THEN p.montant
                ELSE 0
            END
        ";
    }

    // GET : statistiques des revenus
    public function statistiquesRevenus(Request $request)
    {
        $montant = $this->montantReference();

        $resultat = $this->requeteRevenus($request)
            ->selectRaw("
                COALESCE(SUM(
                    CASE
                        WHEN p.type_paiement = 'location'
                        THEN ($montant)
                        ELSE 0
                    END
                ), 0) as montant_locations,

                COALESCE(SUM(
                    CASE
                        WHEN p.type_paiement = 'location'
                        THEN ($montant) * 0.06
                        WHEN p.type_paiement = 'premium'
                        THEN p.montant
                        ELSE 0
                    END
                ), 0) as revenu_plateforme,

                COALESCE(SUM(
                    CASE
                        WHEN p.type_paiement = 'location'
                        THEN ($montant) * 0.06
                        ELSE 0
                    END
                ), 0) as commissions_locations,

                COALESCE(SUM(
                    CASE
                        WHEN p.type_paiement = 'premium'
                        THEN p.montant
                        ELSE 0
                    END
                ), 0) as revenus_premium,

                COUNT(*) as nombre_paiements
            ")
            ->first();

        return response()->json([
            'success' => true,
            'statistiques' => [
                'montant_locations' => round($resultat->montant_locations, 2),
                'commissions_locations' => round($resultat->commissions_locations, 2),
                'revenus_premium' => round($resultat->revenus_premium, 2),
                'revenu_total_plateforme' => round($resultat->revenu_plateforme, 2),
                'nombre_paiements' => $resultat->nombre_paiements,
            ]
        ]);
    }

    // GET : évolution des revenus pour le graphique
    public function evolutionRevenus(Request $request)
    {
        $montant = $this->montantReference();

        $evolution = $this->requeteRevenus($request)
            ->selectRaw("
                DATE(p.date_paiement) as date,

                SUM(
                    CASE
                        WHEN p.type_paiement = 'location'
                        THEN ($montant) * 0.06
                        ELSE 0
                    END
                ) as revenus_locations,

                SUM(
                    CASE
                        WHEN p.type_paiement = 'premium'
                        THEN p.montant
                        ELSE 0
                    END
                ) as revenus_premium,

                SUM(
                    CASE
                        WHEN p.type_paiement = 'location'
                        THEN ($montant) * 0.06
                        WHEN p.type_paiement = 'premium'
                        THEN p.montant
                        ELSE 0
                    END
                ) as revenu_total
            ")
            ->groupByRaw('DATE(p.date_paiement)')
            ->orderBy('date')
            ->get();

        return response()->json([
            'success' => true,
            'evolution' => $evolution
        ]);
    }

    // GET : historique des transactions
    public function listerTransactions(Request $request)
    {
        $transactions = $this->requeteRevenus($request)
            ->select(
                'p.id',
                'p.type_paiement',
                'p.montant',
                'p.statut',
                'p.reference_transaction',
                'p.date_paiement',
                'p.reservation_id',
                'p.demande_premium_id'
            )
            ->selectRaw("
                CASE
                    WHEN p.type_paiement = 'location'
                    THEN COALESCE(r.prix_total, p.montant) * 0.06
                    WHEN p.type_paiement = 'premium'
                    THEN p.montant
                    ELSE 0
                END as revenu_plateforme
            ")
            ->orderByDesc('p.date_paiement')
            ->paginate(10);

        return response()->json([
            'success' => true,
            'transactions' => $transactions
        ]);
    }
}
