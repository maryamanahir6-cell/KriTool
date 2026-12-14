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
            if (! Schema::hasColumn('evaluations', 'commentaire_objet')) {
                $table->text('commentaire_objet')->nullable();
            }
            if (! Schema::hasColumn('evaluations', 'commentaire_personne')) {
                $table->text('commentaire_personne')->nullable();
            }
            if (! Schema::hasColumn('evaluations', 'email_envoye')) {
                $table->boolean('email_envoye')->default(false);
            }
            if (! Schema::hasColumn('evaluations', 'relance_2j_envoyee')) {
                $table->boolean('relance_2j_envoyee')->default(false);
            }
            if (! Schema::hasColumn('evaluations', 'relance_5j_envoyee')) {
                $table->boolean('relance_5j_envoyee')->default(false);
            }
            if (! Schema::hasColumn('evaluations', 'publication_prete')) {
                $table->boolean('publication_prete')->default(false);
            }
            if (! Schema::hasIndex('evaluations', 'idx_evaluations_email_demande')) {
                $table->index(['email_envoye', 'date_demande'], 'idx_evaluations_email_demande');
            }
            if (! Schema::hasIndex('evaluations', 'idx_evaluations_publication')) {
                $table->index(['publication_prete', 'date_demande'], 'idx_evaluations_publication');
            }
        });

        DB::table('evaluations')->update([
            'email_envoye' => true,
            'relance_2j_envoyee' => true,
            'relance_5j_envoyee' => true,
        ]);

        DB::table('evaluations')
            ->whereNotNull('date_reponse')
            ->update(['publication_prete' => true]);

        DB::table('evaluations')
            ->whereNotNull('date_reponse')
            ->whereNotNull('commentaire')
            ->update(['commentaire_personne' => DB::raw('commentaire')]);

        Schema::table('reservations', function (Blueprint $table) {
            if (! Schema::hasColumn('reservations', 'evaluation_demandee_at')) {
                $table->dateTime('evaluation_demandee_at')->nullable();
            }
            if (! Schema::hasIndex('reservations', 'idx_reservations_evaluation_pending')) {
                $table->index(['statut', 'evaluation_demandee_at'], 'idx_reservations_evaluation_pending');
            }
        });

        DB::table('reservations')
            ->where('statut', 'terminee')
            ->update(['evaluation_demandee_at' => now()]);

        if (! Schema::hasTable('reponses_evaluation')) {
            Schema::create('reponses_evaluation', function (Blueprint $table) {
                $table->bigIncrements('id');
                $table->unsignedInteger('evaluation_id');
                $table->string('code_critere', 80);
                $table->string('libelle_critere', 180);
                $table->string('code_option', 80);
                $table->string('libelle_option', 180);
                $table->timestamps();

                $table->unique(['evaluation_id', 'code_critere'], 'uq_reponses_evaluation_critere');
                $table->foreign('evaluation_id', 'fk_reponses_evaluation_evaluation')
                    ->references('id')
                    ->on('evaluations')
                    ->cascadeOnDelete();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('reponses_evaluation');

        Schema::table('reservations', function (Blueprint $table) {
            $table->dropIndex('idx_reservations_evaluation_pending');
            $table->dropColumn('evaluation_demandee_at');
        });

        Schema::table('evaluations', function (Blueprint $table) {
            if (Schema::hasIndex('evaluations', 'idx_evaluations_email_demande')) {
                $table->dropIndex('idx_evaluations_email_demande');
            }
            if (Schema::hasIndex('evaluations', 'idx_evaluations_publication')) {
                $table->dropIndex('idx_evaluations_publication');
            }
            $table->dropColumn([
                'email_envoye',
                'relance_2j_envoyee',
                'relance_5j_envoyee',
                'publication_prete',
            ]);
        });
    }
};
