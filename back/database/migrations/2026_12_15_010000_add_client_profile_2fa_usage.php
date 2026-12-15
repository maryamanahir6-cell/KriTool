<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("ALTER TABLE codes_2fa MODIFY usage_code ENUM('confirmation_reservation', 'fiche_client', 'profil_partenaire', 'profil_client', 'session_demande') NULL DEFAULT NULL");
    }

    public function down(): void
    {
        // Keep the usage value available for any outstanding client profile codes.
    }
};
