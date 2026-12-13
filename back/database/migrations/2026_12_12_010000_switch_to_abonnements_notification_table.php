<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('abonnements_notification', function (Blueprint $table) {
            $table->unsignedInteger('partenaire_id')->nullable()->after('objet_id');
            $table->unique(
                ['client_id', 'objet_id'],
                'uq_abonnement_client_objet'
            );
            $table->unique(
                ['client_id', 'partenaire_id'],
                'uq_abonnement_client_partenaire'
            );
            $table->index('partenaire_id', 'idx_abonnement_partenaire');
            $table->foreign('partenaire_id', 'fk_abonnement_partenaire')
                ->references('id')
                ->on('utilisateurs')
                ->cascadeOnDelete();
        });

        if (Schema::hasTable('abonnements_partenaires')) {
            DB::table('abonnements_partenaires')
                ->orderBy('id')
                ->get(['client_id', 'partenaire_id'])
                ->each(function ($abonnement) {
                    DB::table('abonnements_notification')->updateOrInsert(
                        [
                            'client_id' => $abonnement->client_id,
                            'partenaire_id' => $abonnement->partenaire_id,
                        ],
                        [
                            'categorie_id' => null,
                            'ville' => null,
                            'objet_id' => null,
                        ]
                    );
                });

            Schema::dropIfExists('abonnements_partenaires');
        }
    }

    public function down(): void
    {
        Schema::create('abonnements_partenaires', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('client_id');
            $table->unsignedInteger('partenaire_id');
            $table->timestamp('created_at')->useCurrent();
            $table->unique(['client_id', 'partenaire_id']);
            $table->index('partenaire_id');
            $table->foreign('client_id')
                ->references('id')
                ->on('utilisateurs')
                ->cascadeOnDelete();
            $table->foreign('partenaire_id')
                ->references('id')
                ->on('utilisateurs')
                ->cascadeOnDelete();
        });

        DB::table('abonnements_notification')
            ->whereNotNull('partenaire_id')
            ->orderBy('id')
            ->get(['client_id', 'partenaire_id'])
            ->each(function ($abonnement) {
                DB::table('abonnements_partenaires')->insertOrIgnore([
                    'client_id' => $abonnement->client_id,
                    'partenaire_id' => $abonnement->partenaire_id,
                    'created_at' => now(),
                ]);
            });

        Schema::table('abonnements_notification', function (Blueprint $table) {
            $table->dropForeign('fk_abonnement_partenaire');
            $table->dropIndex('idx_abonnement_partenaire');
            $table->dropUnique('uq_abonnement_client_objet');
            $table->dropUnique('uq_abonnement_client_partenaire');
            $table->dropColumn('partenaire_id');
        });
    }
};
