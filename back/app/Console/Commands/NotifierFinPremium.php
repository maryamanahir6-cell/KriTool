<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class NotifierFinPremium extends Command
{
    protected $signature = 'premium:notifier-expiration';

    protected $description = 'Notifie les partenaires lorsque leur Premium approche de la fin';

    public function handle(): int
    {
        $joursAvant = max(1, (int) config('services.premium.reminder_days', 3));
        $aujourdhui = now()->startOfDay();
        $limite = $aujourdhui->copy()->addDays($joursAvant);

        $annonces = DB::table('annonces as a')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->whereNotNull('a.premium_fin')
            ->whereDate('a.premium_fin', '>=', $aujourdhui->toDateString())
            ->whereDate('a.premium_fin', '<=', $limite->toDateString())
            ->select([
                'a.id',
                'a.premium_fin',
                'o.nom',
                'o.partenaire_id',
            ])
            ->get();

        $notificationsCrees = 0;

        foreach ($annonces as $annonce) {
            $notificationsCrees += DB::transaction(function () use ($annonce, $joursAvant) {
                $annonceVerrouillee = DB::table('annonces')
                    ->where('id', $annonce->id)
                    ->lockForUpdate()
                    ->first();

                if (
                    ! $annonceVerrouillee
                    || ! $annonceVerrouillee->premium_fin
                ) {
                    return 0;
                }

                $fin = \Illuminate\Support\Carbon::parse($annonceVerrouillee->premium_fin)->startOfDay();
                $aujourdhui = now()->startOfDay();
                $limite = $aujourdhui->copy()->addDays($joursAvant);

                if ($fin->lt($aujourdhui) || $fin->gt($limite)) {
                    return 0;
                }

                $cycle = 'premium_fin:' . $fin->toDateString();
                $debutRappel = $fin->copy()->subDays($joursAvant);
                $existe = DB::table('notifications')
                    ->where('utilisateur_id', $annonce->partenaire_id)
                    ->where('annonce_id', $annonce->id)
                    ->where('type', 'premium_expiration_proche')
                    ->where(function ($rappel) use ($cycle, $debutRappel, $fin) {
                        $rappel->where('action', $cycle)->orWhere(function ($ancien) use ($debutRappel, $fin) {
                            $ancien->whereNull('action')
                                ->whereDate('created_at', '>=', $debutRappel->toDateString())
                                ->whereDate('created_at', '<=', $fin->toDateString());
                        });
                    })
                    ->exists();

                if ($existe) {
                    return 0;
                }

                $joursRestants = (int) $aujourdhui->diffInDays($fin, false);
                $delai = $joursRestants === 0
                    ? 'expire aujourd’hui'
                    : 'expire dans ' . $joursRestants . ' jour' . ($joursRestants > 1 ? 's' : '');

                DB::table('notifications')->insert([
                    'utilisateur_id' => $annonce->partenaire_id,
                    'type' => 'premium_expiration_proche',
                    'action' => $cycle,
                    'reservation_id' => null,
                    'annonce_id' => $annonce->id,
                    'reclamation_id' => null,
                    'message' => mb_substr('Votre forfait Premium pour « ' . $annonce->nom
                        . ' » ' . $delai . '. Si cette mise en avant vous a plu, vous pouvez renouveler votre forfait depuis Mes annonces.', 0, 255),
                    'lu' => 0,
                    'created_at' => now(),
                ]);

                return 1;
            });
        }

        $this->info($notificationsCrees . ' notification(s) de fin Premium créée(s).');

        return self::SUCCESS;
    }
}
