<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('reservations', 'motif_refus')) {
            Schema::table('reservations', function (Blueprint $table) {
                $table->string('motif_refus')->nullable()->after('statut');
            });
        }

        DB::statement("ALTER TABLE reservations MODIFY statut ENUM('en_attente', 'confirmee', 'refusee', 'terminee', 'annulee', 'expiree') NOT NULL DEFAULT 'en_attente'");
        DB::statement("ALTER TABLE codes_2fa MODIFY usage_code ENUM('confirmation_reservation', 'fiche_client', 'profil_partenaire', 'session_demande') NULL DEFAULT NULL");
    }

    public function down(): void
    {
        // Garder les statuts, les motifs de refus et les usages des codes déjà enregistrés.
    }
};
