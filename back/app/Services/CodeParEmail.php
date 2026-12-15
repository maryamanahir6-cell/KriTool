<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class CodeParEmail
{
    public const DUREE_SECONDES = 120;

    public static function expiration(): Carbon
    {
        return now()->startOfSecond()->addSeconds(self::DUREE_SECONDES);
    }

    public static function essaisMaximum(): int
    {
        return max(1, (int) (DB::table('parametres')->where('cle', 'essais_max_2fa')->value('valeur') ?: 3));
    }

    public static function horloge(Carbon $expiration): array
    {
        $heure = now()->startOfSecond();
        return [
            'expires_at' => $expiration->toIso8601String(),
            'server_time' => $heure->toIso8601String(),
            'expires_in' => max(0, $expiration->timestamp - $heure->timestamp),
            'max_attempts' => self::essaisMaximum(),
        ];
    }

    private static function codes(int $utilisateur, ?int $reservation, ?string $usage)
    {
        return DB::table('codes_2fa')->where('utilisateur_id', $utilisateur)
            ->where('reservation_id', $reservation)->where('usage_code', $usage);
    }

    public static function generer(int $utilisateur, ?int $reservation = null, ?string $usage = null): array
    {
        return DB::transaction(function () use ($utilisateur, $reservation, $usage) {
            DB::table('utilisateurs')->where('id', $utilisateur)->lockForUpdate()->first();
            $codes = self::codes($utilisateur, $reservation, $usage);
            $precedent = (clone $codes)->latest('id')->value('code_hash');
            $codes->where('utilise', false)->update(['utilise' => true]);
            do {
                $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            } while ($precedent && Hash::check($code, $precedent));
            $expiration = self::expiration();

            $id = DB::table('codes_2fa')->insertGetId([
                'utilisateur_id' => $utilisateur,
                'reservation_id' => $reservation,
                'usage_code' => $usage,
                'code_hash' => Hash::make($code),
                'expire_at' => $expiration,
                'created_at' => $expiration->copy()->subSeconds(self::DUREE_SECONDES),
            ]);

            return [$code, $expiration, $id];
        }, 3);
    }

    public static function verifier(int $utilisateur, ?int $reservation, ?string $usage, string $saisie): array
    {
        return DB::transaction(function () use ($utilisateur, $reservation, $usage, $saisie) {
            DB::table('utilisateurs')->where('id', $utilisateur)->lockForUpdate()->first();
            $code = self::codes($utilisateur, $reservation, $usage)
                ->where('utilise', false)->where('expire_at', '>', now())
                ->latest('id')->lockForUpdate()->first();
            $max = self::essaisMaximum();

            if (!$code) {
                return ['code' => 'CODE_EXPIRE', 'max_attempts' => $max];
            }

            if ($code->essais >= $max) {
                return ['code' => 'CODE_TENTATIVES_MAX', 'attempts' => $max, 'max_attempts' => $max];
            }

            if (!Hash::check($saisie, $code->code_hash)) {
                $essais = $code->essais + 1;
                DB::table('codes_2fa')->where('id', $code->id)->update(['essais' => $essais]);
                return [
                    'code' => $essais >= $max ? 'CODE_TENTATIVES_MAX' : 'CODE_INCORRECT',
                    'attempts' => $essais,
                    'max_attempts' => $max,
                ];
            }

            DB::table('codes_2fa')->where('id', $code->id)->update(['utilise' => true]);
            return [];
        }, 3);
    }
}
