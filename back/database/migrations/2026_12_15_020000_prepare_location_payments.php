<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('paiements')) {
            Schema::create('paiements', function (Blueprint $table) {
                $table->id();
                $table->unsignedInteger('reservation_id')->nullable()->index();
                $table->unsignedInteger('demande_premium_id')->nullable()->index();
                $table->string('type_paiement', 32);
                $table->decimal('montant', 10, 2);
                $table->string('statut', 32);
                $table->string('reference_transaction', 80)->nullable()->unique();
                $table->dateTime('date_paiement')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('versements_partenaires')) {
            Schema::create('versements_partenaires', function (Blueprint $table) {
                $table->id();
                $table->unsignedInteger('partenaire_id');
                $table->uuid('cle');
                $table->unsignedBigInteger('montant_centimes');
                $table->string('statut', 24)->default('en_attente');
                $table->dateTime('created_at');
                $table->dateTime('traite_at')->nullable();
                $table->string('motif')->nullable();
                $table->string('reference_virement', 120)->nullable();
                $table->unique(['partenaire_id', 'cle']);
            });
        }

        Schema::table('notifications', function (Blueprint $table) {
            $table->string('action', 40)->nullable();
        });

        Schema::create('emails_confirmation_reservation', function (Blueprint $table) {
            $table->unsignedInteger('reservation_id')->primary();
            $table->foreign('reservation_id')->references('id')->on('reservations')->cascadeOnDelete();
            $table->dateTime('envoye_at')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('emails_confirmation_reservation');
        Schema::table('notifications', function (Blueprint $table) {
            $table->dropColumn('action');
        });
        // Conserver les paiements, y compris quand la table a été ajoutée ici.
    }
};
