<?php

namespace App\Http\Controllers\Partenaire;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
//archiver les annoces dans la date de disponibilte atteint
class ArchiverAnnoncesExpirees extends Command
{
    protected $signature = 'annonces:archiver-expirees';

    protected $description = 'Archive les annonces actives dont la date de disponibilité est atteinte';

    public function handle(): int
    {
        $archivees = DB::table('annonces')
            ->where('statut', 'active')
            ->whereDate('date_dispo_fin', '<=', now()->toDateString())
            ->update(['statut' => 'archivee']);

        $this->info($archivees . ' annonce(s) archivée(s).');

        return self::SUCCESS;
    }
}
