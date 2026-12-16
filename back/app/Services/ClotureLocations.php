<?php

namespace App\Services;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class ClotureLocations
{
    public function terminer(Builder $reservations): void
    {
        $reservations
            ->whereIn('statut', ['confirmee', 'en_cours'])
            ->where('date_fin', '<', now('Africa/Casablanca')->toDateString())
            ->update([
                'statut' => 'terminee',
                'cloturee_automatiquement_at' => now(),
            ]);
    }

    public function pourPartenaire(int $partenaireId): void
    {
        $annonces = DB::table('annonces as a')
            ->join('objets as o', 'a.objet_id', '=', 'o.id')
            ->where('o.partenaire_id', $partenaireId)
            ->select('a.id');

        $this->terminer(DB::table('reservations')->whereIn('annonce_id', $annonces));
    }
}
