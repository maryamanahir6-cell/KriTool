<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('emails_confirmation_reservation', function (Blueprint $table) {
            $table->boolean('partenaire_en_attente')->default(false)->index();
        });
    }

    public function down(): void
    {
        Schema::table('emails_confirmation_reservation', function (Blueprint $table) {
            $table->dropIndex(['partenaire_en_attente']);
            $table->dropColumn('partenaire_en_attente');
        });
    }
};
