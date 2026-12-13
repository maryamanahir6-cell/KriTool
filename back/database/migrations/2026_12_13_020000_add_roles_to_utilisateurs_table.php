<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('utilisateurs', 'roles')) {
            Schema::table('utilisateurs', function (Blueprint $table) {
                $table->json('roles')->nullable()->after('role');
            });
        }

        DB::table('utilisateurs')
            ->select(['id', 'role'])
            ->whereNull('roles')
            ->orderBy('id')
            ->chunkById(100, function ($utilisateurs) {
                foreach ($utilisateurs as $utilisateur) {
                    DB::table('utilisateurs')
                        ->where('id', $utilisateur->id)
                        ->update(['roles' => json_encode([$utilisateur->role])]);
                }
            });
    }

    public function down(): void
    {
        if (Schema::hasColumn('utilisateurs', 'roles')) {
            Schema::table('utilisateurs', function (Blueprint $table) {
                $table->dropColumn('roles');
            });
        }
    }
};
