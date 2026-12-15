<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const TYPES = [
        'annonce',
        'demande_reservation',
        'reservation',
        'annulation',
        'retour',
        'caution',
        'evaluation',
        'reclamation',
        'compte',
        'paiement',
        'email_evaluation',
        'email_confirmation',
        'premium',
        'demande_recue',
        'reservation_annulee',
        'retour_prevu',
        'avis_client_publie',
        'email_evaluation_envoye',
        'email_confirmation_envoye',
        'paiement_en_ligne_recu',
        'premium_accepte',
        'premium_refuse',
        'premium_expiration_proche',
    ];

    public function up(): void
    {
        $this->modifierTypes(self::TYPES);
    }

    public function down(): void
    {
        DB::table('notifications')
            ->where('type', 'premium_expiration_proche')
            ->update(['type' => 'premium']);

        $types = array_values(array_filter(
            self::TYPES,
            fn (string $type) => $type !== 'premium_expiration_proche'
        ));

        $this->modifierTypes($types);
    }

    private function modifierTypes(array $types): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        $valeurs = implode(
            ', ',
            array_map(fn (string $type) => DB::getPdo()->quote($type), $types)
        );

        DB::statement("ALTER TABLE notifications MODIFY type ENUM({$valeurs}) NOT NULL");
    }
};
