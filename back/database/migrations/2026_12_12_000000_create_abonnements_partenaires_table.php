<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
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
    }

    public function down(): void
    {
        Schema::dropIfExists('abonnements_partenaires');
    }
};
