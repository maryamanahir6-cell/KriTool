<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const TABLES = ['objets', 'reservations'];

    public function up(): void
    {
        if (!Schema::hasTable('quantites_historiques')) {
            Schema::create('quantites_historiques', function (Blueprint $table) {
                $table->string('origine', 20);
                $table->unsignedInteger('ligne_id');
                $table->unsignedInteger('ancienne_quantite');
                $table->primary(['origine', 'ligne_id']);
            });
        }

        foreach (self::TABLES as $table) {
            if (!Schema::hasColumn($table, 'quantite')) {
                continue;
            }

            DB::table('quantites_historiques')->insertOrIgnoreUsing(
                ['origine', 'ligne_id', 'ancienne_quantite'],
                DB::table($table)->where('quantite', '<>', 1)
                    ->selectRaw('? AS origine, id, quantite', [$table]),
            );
            Schema::table($table, fn (Blueprint $schema) => $schema->dropColumn('quantite'));
        }

        if (Schema::hasColumn('objets', 'valeur')) {
            Schema::table('objets', fn (Blueprint $schema) => $schema->dropColumn('valeur'));
        }

        DB::statement('DROP FUNCTION IF EXISTS fn_quantite_disponible');
    }

    public function down(): void
    {
        foreach (self::TABLES as $table) {
            if (!Schema::hasColumn($table, 'quantite')) {
                Schema::table($table, fn (Blueprint $schema) => $schema->unsignedInteger('quantite')->default(1));
            }

            DB::table('quantites_historiques')->where('origine', $table)
                ->orderBy('ligne_id')->each(function ($ligne) use ($table) {
                    DB::table($table)->where('id', $ligne->ligne_id)->update(['quantite' => $ligne->ancienne_quantite]);
                });
        }

        if (!Schema::hasColumn('objets', 'valeur')) {
            Schema::table('objets', fn (Blueprint $schema) => $schema->decimal('valeur', 10, 2)->nullable());
        }
    }
};
