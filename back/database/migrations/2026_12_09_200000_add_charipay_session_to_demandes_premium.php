<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('demandes_premium', function (Blueprint $table) {
            $table->string('charipay_session_id')->nullable()->unique();
        });
    }

    public function down(): void
    {
        Schema::table('demandes_premium', function (Blueprint $table) {
            $table->dropUnique(['charipay_session_id']);
            $table->dropColumn('charipay_session_id');
        });
    }
};
