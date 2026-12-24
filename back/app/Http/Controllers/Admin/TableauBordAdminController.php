<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TableauBordAdminController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        abort_if(!$user || $user->role !== 'admin', 403, 'Accès réservé à l’administrateur.');

        $validated = $request->validate([
            'periode' => 'sometimes|in:7j,30j,12m',
        ]);
        $periode = $validated['periode'] ?? '7j';
        $maintenant = Carbon::now();
        $mensuel = $periode === '12m';

        if ($mensuel) {
            $debut = $maintenant->copy()->startOfMonth()->subMonths(11);
        } else {
            $jours = $periode === '30j' ? 30 : 7;
            $debut = $maintenant->copy()->startOfDay()->subDays($jours - 1);
        }

        $points = [];
        $curseur = $debut->copy();
        $limite = $mensuel ? $maintenant->copy()->startOfMonth() : $maintenant->copy()->startOfDay();
        while ($curseur <= $limite) {
            $date = $mensuel ? $curseur->copy()->startOfMonth() : $curseur;
            $cle = $date->format('Y-m-d');
            $points[$cle] = ['date' => $cle, 'clients' => 0, 'partenaires' => 0];
            $curseur = $mensuel ? $curseur->addMonth() : $curseur->addDay();
        }
        //les utilsateur inscrits 
        $inscriptions = DB::table('utilisateurs')
            ->whereIn('role', ['client', 'partenaire'])
            ->whereBetween('created_at', [$debut, $maintenant])
            ->get(['role', 'created_at']);

        foreach ($inscriptions as $inscription) {
            $dateInscription = Carbon::parse($inscription->created_at);
            $cle = $mensuel
                ? $dateInscription->startOfMonth()->format('Y-m-d')
                : $dateInscription->format('Y-m-d');
            if (isset($points[$cle])) {
                $serie = $inscription->role === 'client' ? 'clients' : 'partenaires';
                $points[$cle][$serie]++;
            }
        }

        $idCategorie = "CASE WHEN p.type_paiement = 'location' THEN c_location.id WHEN p.type_paiement = 'premium' THEN c_premium.id ELSE NULL END";
        $nomCategorie = "CASE WHEN p.type_paiement = 'location' THEN COALESCE(c_location.nom, 'Autres') WHEN p.type_paiement = 'premium' THEN COALESCE(c_premium.nom, 'Autres') ELSE 'Autres' END";
        $revenusParCategorie = DB::table('paiements as p')
            ->leftJoin('reservations as r', 'r.id', '=', 'p.reservation_id')
            ->leftJoin('annonces as a_location', 'a_location.id', '=', 'r.annonce_id')
            ->leftJoin('objets as o_location', 'o_location.id', '=', 'a_location.objet_id')
            ->leftJoin('categories as c_location', 'c_location.id', '=', 'o_location.categorie_id')
            ->leftJoin('demandes_premium as d', 'd.id', '=', 'p.demande_premium_id')
            ->leftJoin('annonces as a_premium', 'a_premium.id', '=', 'd.annonce_id')
            ->leftJoin('objets as o_premium', 'o_premium.id', '=', 'a_premium.objet_id')
            ->leftJoin('categories as c_premium', 'c_premium.id', '=', 'o_premium.categorie_id')
            ->where('p.statut', 'confirme')
            ->whereNotNull('p.date_paiement')
            ->selectRaw("$idCategorie as categorie_id, $nomCategorie as nom")
            ->selectRaw("
                COALESCE(SUM(
                    CASE
                        WHEN p.type_paiement = 'location' THEN COALESCE(r.prix_total, p.montant) * 0.06
                        WHEN p.type_paiement = 'premium' THEN p.montant
                        ELSE 0
                    END
                ), 0) as montant
            ")
            ->groupByRaw("$idCategorie, $nomCategorie")
            ->get()
            ->map(static function ($categorie) {
                return [
                    'categorie_id' => $categorie->categorie_id === null ? null : (int) $categorie->categorie_id,
                    'nom' => $categorie->nom,
                    'montant' => (float) $categorie->montant,
                ];
            })
            ->filter(static fn (array $categorie) => $categorie['montant'] > 0)
            ->values();
        $revenuTotal = $revenusParCategorie->sum('montant');
        $revenusParCategorie = $revenusParCategorie->map(static function (array $categorie) use ($revenuTotal) {
            $categorie['pourcentage'] = $revenuTotal > 0
                ? round($categorie['montant'] / $revenuTotal * 100, 2)
                : 0;
            return $categorie;
        });

        return response()->json([
            'periode' => [
                'cle' => $periode,
                'debut' => $debut->toDateString(),
                'fin' => $maintenant->toDateString(),
            ],
            'indicateurs' => [
                'utilisateurs_inscrits' => [
                    'valeur' => DB::table('utilisateurs')->count(),
                    'variation_pourcent' => null,
                ],
                'partenaires_actifs' => [
                    'valeur' => DB::table('utilisateurs')
                        ->where('role', 'partenaire')
                        ->where('statut_compte', 'actif')
                        ->count(),
                    'variation_pourcent' => null,
                ],
                'reclamations' => [
                    'valeur' => DB::table('reclamations')->count(),
                    'variation_pourcent' => null,
                ],
                'revenus_totaux' => [
                    'valeur' => (float) $revenuTotal,
                    'variation_pourcent' => null,
                ],
            ],
            'evolution_clients_partenaires' => array_values($points),
            'revenus_par_categorie' => $revenusParCategorie,
        ]);
    }
}
