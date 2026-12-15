<?php

use App\Console\Commands\TraiterEvaluationsReservations;
use App\Console\Commands\NotifierFinPremium;
use App\Services\ConfirmationReservation;
use Illuminate\Support\Facades\DB;
use App\Http\Controllers\Partenaire\ArchiverAnnoncesExpirees;
use Illuminate\Console\Application;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Application::starting(function ($artisan) {
    $artisan->resolveCommands([
        ArchiverAnnoncesExpirees::class,
        TraiterEvaluationsReservations::class,
        NotifierFinPremium::class,
    ]);
});

Schedule::command('annonces:archiver-expirees')
    ->everyMinute()
    ->withoutOverlapping();

Schedule::command('evaluations:traiter-cycle')
    ->everyMinute()
    ->withoutOverlapping();

Schedule::command('premium:notifier-expiration')
    ->hourly()
    ->withoutOverlapping();

Artisan::command('reservations:renvoyer-confirmations', function () {
    DB::table('emails_confirmation_reservation')
        ->where(function ($requete) {
            $requete->whereNull('envoye_at')->orWhere('partenaire_en_attente', true);
        })
        ->orderBy('reservation_id')
        ->chunkById(50, function ($emails) {
            foreach ($emails as $email) {
                app(ConfirmationReservation::class)->envoyer($email->reservation_id);
            }
        }, 'reservation_id');
});

Schedule::command('reservations:renvoyer-confirmations')->everyMinute()->withoutOverlapping();
