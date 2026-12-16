<?php

namespace App\Services;

use Illuminate\Support\Carbon;

class DureePremium
{
    public static function expiration(Carbon $debut, int $forfait): Carbon
    {
        return match ($forfait) {
            1 => $debut->copy()->addDays(7),
            2 => $debut->copy()->addDays(15),
            4 => $debut->copy()->addMonthNoOverflow(),
            default => $debut->copy()->addWeeks($forfait),
        };
    }
}
