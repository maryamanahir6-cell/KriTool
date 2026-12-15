<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('reservations', 'mode_paiement')) {
            Schema::table('reservations', function (Blueprint $table) {
                $table->string('mode_paiement', 20)->nullable();
            });
        }
    }

    public function down(): void
    {
        // Conserver les préférences déjà enregistrées.
    }
};
