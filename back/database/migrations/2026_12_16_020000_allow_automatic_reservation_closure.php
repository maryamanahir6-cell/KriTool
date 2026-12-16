<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $connexion = DB::connection();
        $supprimer = $connexion->isMaria() ? 'DROP CONSTRAINT' : 'DROP CHECK';
        $contrainteActuelle = $connexion->table('information_schema.TABLE_CONSTRAINTS')
            ->whereRaw('TABLE_SCHEMA = DATABASE()')
            ->where('TABLE_NAME', 'reservations')
            ->where('CONSTRAINT_TYPE', 'CHECK')
            ->where('CONSTRAINT_NAME', 'ck_reservations_terminee')
            ->exists();
        $ancienneContrainte = $contrainteActuelle ? "$supprimer ck_reservations_terminee," : '';

        $connexion->statement("
            ALTER TABLE reservations
                $ancienneContrainte
                ADD COLUMN cloturee_automatiquement_at DATETIME NULL,
                ADD CONSTRAINT ck_reservations_cloture CHECK (
                    statut <> 'terminee'
                    OR date_retour IS NOT NULL
                    OR cloturee_automatiquement_at IS NOT NULL
                )
        ");
    }

    public function down(): void
    {
        $connexion = DB::connection();
        $supprimer = $connexion->isMaria() ? 'DROP CONSTRAINT' : 'DROP CHECK';

        $connexion->statement("
            ALTER TABLE reservations
                $supprimer ck_reservations_cloture,
                DROP COLUMN cloturee_automatiquement_at,
                ADD CONSTRAINT ck_reservations_terminee CHECK (
                    statut <> 'terminee' OR date_retour IS NOT NULL
                )
        ");
    }
};
