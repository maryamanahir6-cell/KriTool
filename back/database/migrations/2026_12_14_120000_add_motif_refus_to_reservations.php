<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('reservations') && !Schema::hasColumn('reservations', 'motif_refus')) {
            Schema::table('reservations', function (Blueprint $table): void {
                $table->string('motif_refus', 255)->nullable()->after('statut');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('reservations') && Schema::hasColumn('reservations', 'motif_refus')) {
            Schema::table('reservations', function (Blueprint $table): void {
                $table->dropColumn('motif_refus');
            });
        }
    }
};
