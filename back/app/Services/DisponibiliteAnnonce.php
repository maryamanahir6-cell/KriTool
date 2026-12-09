<?php

namespace App\Services;

use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class DisponibiliteAnnonce
{
    public static function reservationsConfirmees(
        int $objetId,
        string $dateDebut,
        string $dateFin
    ): Collection {
        return DB::table('reservations as r')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->where('a.objet_id', $objetId)
            ->where('r.statut', 'confirmee')
            ->where('r.date_debut', '<=', $dateFin)
            ->where('r.date_fin', '>=', $dateDebut)
            ->get(['r.date_debut', 'r.date_fin', 'r.quantite']);
    }

    public static function peutReserver(
        int $stock,
        string $dateDebut,
        string $dateFin,
        int $quantiteDemandee,
        iterable $reservations
    ): bool {
        if ($stock < 1 || $quantiteDemandee < 1) {
            return false;
        }

        $finExclusive = CarbonImmutable::parse($dateFin, 'UTC')
            ->addDay()
            ->toDateString();
        $evenements = [$dateDebut => 0, $finExclusive => 0];

        foreach ($reservations as $reservation) {
            $debut = max($dateDebut, substr((string) $reservation->date_debut, 0, 10));
            $fin = min($dateFin, substr((string) $reservation->date_fin, 0, 10));

            if ($debut > $fin) {
                continue;
            }

            $evenements[$debut] = ($evenements[$debut] ?? 0) + (int) $reservation->quantite;
            $lendemainFin = CarbonImmutable::parse($fin, 'UTC')->addDay()->toDateString();
            $evenements[$lendemainFin] = ($evenements[$lendemainFin] ?? 0) - (int) $reservation->quantite;
        }

        ksort($evenements, SORT_STRING);
        $quantiteReservee = 0;

        foreach ($evenements as $date => $variation) {
            $quantiteReservee += $variation;
            if ($date < $finExclusive && $quantiteReservee + $quantiteDemandee > $stock) {
                return false;
            }
        }

        return true;
    }

    public static function prochainePeriodeDisponible(
        int $stock,
        int $duree,
        string $dateDisponibleDebut,
        string $dateDisponibleFin,
        string $debutRecherche,
        int $quantiteDemandee,
        iterable $reservations
    ): ?array {
        if ($stock < $quantiteDemandee || $duree < 1) {
            return null;
        }

        $debut = max($dateDisponibleDebut, $debutRecherche);
        if ($debut > $dateDisponibleFin) {
            return null;
        }

        $finExclusive = CarbonImmutable::parse($dateDisponibleFin, 'UTC')
            ->addDay()
            ->toDateString();
        $evenements = [$debut => 0, $finExclusive => 0];

        foreach ($reservations as $reservation) {
            $debutReserve = max($debut, substr((string) $reservation->date_debut, 0, 10));
            $finReserve = min($dateDisponibleFin, substr((string) $reservation->date_fin, 0, 10));

            if ($debutReserve > $finReserve) {
                continue;
            }

            $evenements[$debutReserve] = ($evenements[$debutReserve] ?? 0) + (int) $reservation->quantite;
            $lendemainFin = CarbonImmutable::parse($finReserve, 'UTC')->addDay()->toDateString();
            $evenements[$lendemainFin] = ($evenements[$lendemainFin] ?? 0) - (int) $reservation->quantite;
        }

        ksort($evenements, SORT_STRING);
        $dates = array_keys($evenements);
        $quantiteReservee = 0;
        $periodesLibres = [];

        for ($index = 0; $index < count($dates) - 1; $index++) {
            $dateSegment = $dates[$index];
            $quantiteReservee += $evenements[$dateSegment];
            $dateSegmentFin = CarbonImmutable::parse($dates[$index + 1], 'UTC')
                ->subDay()
                ->toDateString();
            $segmentDebut = max($dateSegment, $debut);
            $segmentFin = min($dateSegmentFin, $dateDisponibleFin);

            if ($segmentDebut > $segmentFin || $quantiteReservee + $quantiteDemandee > $stock) {
                continue;
            }

            $dernier = count($periodesLibres) - 1;
            if ($dernier >= 0 && $segmentDebut <= CarbonImmutable::parse($periodesLibres[$dernier]['fin'], 'UTC')->addDay()->toDateString()) {
                $periodesLibres[$dernier]['fin'] = $segmentFin;
            } else {
                $periodesLibres[] = ['debut' => $segmentDebut, 'fin' => $segmentFin];
            }

            $periode = $periodesLibres[count($periodesLibres) - 1];
            $joursDisponibles = (int) CarbonImmutable::parse($periode['debut'], 'UTC')
                ->diffInDays(CarbonImmutable::parse($periode['fin'], 'UTC')) + 1;
            if ($joursDisponibles >= $duree) {
                $dateFin = CarbonImmutable::parse($periode['debut'], 'UTC')
                    ->addDays($duree - 1)
                    ->toDateString();

                return ['debut' => $periode['debut'], 'fin' => $dateFin];
            }
        }

        return null;
    }
}
