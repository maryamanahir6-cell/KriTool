<?php

namespace App\Http\Controllers\Partenaire;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PaiementPremiumController extends Controller
{
    private function partenaire(Request $request): int
    {
        abort_unless(config('services.premium.simulation') === true, 404);
        $user = $request->user();
        abort_unless($user && $user->role === 'partenaire' && $user->statut_compte !== 'suspendu', 403);
        return (int) $user->id;
    }

    private function resume(int $id, int $partenaire)
    {
        $ligne = DB::table('demandes_premium as d')
            ->join('annonces as a', 'a.id', '=', 'd.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('forfaits_premium as f', 'f.id', '=', 'd.forfait_id')
            ->where('d.id', $id)->where('d.partenaire_id', $partenaire)
            ->where('o.partenaire_id', $partenaire)
            ->select('d.id', 'd.annonce_id', 'd.reference', 'o.nom', 'f.duree_semaines', 'd.montant',
                'd.statut_demande', 'd.statut_paiement', 'd.reference_paiement')->first();
        abort_unless($ligne, 404);
        $ligne->id = (int) $ligne->id;
        $ligne->annonce_id = (int) $ligne->annonce_id;
        return $ligne;
    }

    public function afficher(Request $request, int $id)
    {
        return response()->json(['data' => $this->resume($id, $this->partenaire($request))]);
    }

    public function confirmer(Request $request, int $id)
    {
        $partenaire = $this->partenaire($request);
        $request->validate(['scenario' => ['required', 'in:carte_test_acceptee']]);

        $resultat = DB::transaction(function () use ($id, $partenaire) {
            $demande = DB::table('demandes_premium')->where('id', $id)
                ->where('partenaire_id', $partenaire)->lockForUpdate()->first();
            abort_unless($demande, 404);
            $annonce = DB::table('annonces as a')->join('objets as o', 'o.id', '=', 'a.objet_id')
                ->where('a.id', $demande->annonce_id)->where('o.partenaire_id', $partenaire)
                ->select('a.*')->lockForUpdate()->first();
            abort_unless($annonce, 404);
            if ($demande->statut_paiement === 'confirme') {
                return $this->resume($id, $partenaire);
            }
            abort_unless($annonce->statut === 'active' && $demande->statut_demande === 'acceptee'
                && in_array($demande->statut_paiement, ['en_attente', 'autorise'], true), 409);
            $semaines = (int) DB::table('forfaits_premium')->where('id', $demande->forfait_id)
                ->value('duree_semaines');
            abort_unless($semaines > 0 && (float) $demande->montant > 0, 422);
            $date = now();
            $fin = $annonce->premium_fin ? Carbon::parse($annonce->premium_fin) : null;
            $prolonger = $fin && $fin->gt($date);
            DB::table('annonces')->where('id', $annonce->id)->update([
                'premium_debut' => $prolonger ? ($annonce->premium_debut ?? $date) : $date,
                'premium_fin' => ($prolonger ? $fin : $date->copy())->addWeeks($semaines),
            ]);
            DB::table('demandes_premium')->where('id', $id)->update([
                'statut_paiement' => 'confirme',
                'date_paiement' => $date,
                'reference_paiement' => 'SIM-' . Str::upper(Str::random(12)),
                'updated_at' => $date,
            ]);
            return $this->resume($id, $partenaire);
        }, 3);

        return response()->json(['data' => $resultat]);
    }
}
