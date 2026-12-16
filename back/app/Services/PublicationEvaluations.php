<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class PublicationEvaluations
{
    public function publier(?int $reservationId = null): void
    {
        $limite = now()->subDays(7);
        $deuxReponses = DB::table('evaluations')->whereNotNull('date_reponse')
            ->whereIn('type_evaluation', ['client_vers_partenaire', 'partenaire_vers_client'])
            ->select('reservation_id')->groupBy('reservation_id')
            ->havingRaw('COUNT(DISTINCT type_evaluation) = 2');

        DB::table('evaluations as e')
            ->join('reservations as r', 'r.id', '=', 'e.reservation_id')
            ->leftJoinSub($deuxReponses, 'reponses', 'reponses.reservation_id', '=', 'r.id')
            ->where('r.statut', 'terminee')
            ->when($reservationId, fn ($query) => $query->where('r.id', $reservationId))
            ->where('e.visible', false)->whereNotNull('e.date_reponse')
            ->where(function ($eligible) use ($limite) {
                $eligible->whereNotNull('reponses.reservation_id')
                    ->orWhereRaw('COALESCE(r.date_retour, TIMESTAMP(r.date_fin, \'23:59:59\')) <= ?', [$limite]);
            })
            ->update(['e.visible' => true, 'e.publication_prete' => true]);
    }
}
