<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('evaluations', function (Blueprint $table) {
            if (!Schema::hasColumn('evaluations', 'commentaire_objet')) {
                $table->text('commentaire_objet')->nullable()->after('note_personne');
            }
            if (!Schema::hasColumn('evaluations', 'commentaire_personne')) {
                $table->text('commentaire_personne')->nullable()->after('commentaire_objet');
            }
        });

        DB::table('evaluations')
            ->whereNull('commentaire_personne')
            ->whereNotNull('commentaire')
            ->update(['commentaire_personne' => DB::raw('commentaire')]);
    }

    public function down(): void
    {
        Schema::table('evaluations', function (Blueprint $table) {
            if (Schema::hasColumn('evaluations', 'commentaire_objet')) {
                $table->dropColumn('commentaire_objet');
            }
            if (Schema::hasColumn('evaluations', 'commentaire_personne')) {
                $table->dropColumn('commentaire_personne');
            }
        });
    }
};
