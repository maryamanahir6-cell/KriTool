<?php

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
    ]);
});

Schedule::command('annonces:archiver-expirees')
    ->everyMinute()
    ->withoutOverlapping();
