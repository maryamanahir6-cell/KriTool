<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $ajouterStatut = ! Schema::hasColumn('reclamations', 'statut');
        $ajouterResolueAt = ! Schema::hasColumn('reclamations', 'resolue_at');

        if (! $ajouterStatut && ! $ajouterResolueAt) {
            return;
        }

        Schema::table('reclamations', function (Blueprint $table) use ($ajouterStatut, $ajouterResolueAt) {
            if ($ajouterStatut) {
                $table->enum('statut', ['en_cours', 'resolue'])->default('en_cours');
            }
            if ($ajouterResolueAt) {
                $table->dateTime('resolue_at')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('reclamations', function (Blueprint $table) {
            $table->dropColumn(['statut', 'resolue_at']);
        });
    }
};
