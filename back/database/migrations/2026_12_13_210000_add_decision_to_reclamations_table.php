<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reclamations', function (Blueprint $table) {
            if (! Schema::hasColumn('reclamations', 'decision')) {
                $table->enum('decision', ['acceptee', 'refusee'])->nullable()->after('statut');
            }
            if (! Schema::hasIndex('reclamations', 'idx_reclamations_cible_decision')) {
                $table->index(['cible_id', 'decision'], 'idx_reclamations_cible_decision');
            }
        });

        DB::table('parametres')
            ->where('cle', 'seuil_suspension')
            ->where('valeur', '3')
            ->update(['valeur' => '5']);
    }

    public function down(): void
    {
        Schema::table('reclamations', function (Blueprint $table) {
            $table->dropIndex('idx_reclamations_cible_decision');
            $table->dropColumn('decision');
        });
    }
};
