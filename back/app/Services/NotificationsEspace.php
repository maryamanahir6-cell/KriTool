<?php

namespace App\Services;

use App\Models\Utilisateur;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class NotificationsEspace
{
    public static function destinationClient(object $notification): ?string
    {
        $reservation = $notification->reservation_id ?? null;
        $statut = $notification->reservation_statut ?? null;

        if ($notification->type === 'reclamation') {
            return '/dashboard/claims' . ($notification->reclamation_id ? '?reclamation=' . $notification->reclamation_id : '');
        }

        if ($reservation !== null && ($notification->action ?? null) === 'reservation_confirmee_main') {
            return '/dashboard/reservations';
        }

        if ($reservation !== null && (($notification->action ?? null) === 'payer_reservation'
            || ($notification->type === 'reservation' && in_array($statut, ['confirmee', 'en_cours', 'terminee'], true)))) {
            return '/dashboard/payments?reservation=' . $reservation;
        }

        if ($notification->type === 'reservation' && $statut === 'refusee') {
            return '/dashboard/reservations?statut=refusee';
        }

        return $reservation !== null ? '/dashboard/reservations/' . $reservation : null;
    }

    public static function pour(Utilisateur $utilisateur, string $espace): Builder
    {
        $requete = DB::table('notifications')->where('notifications.utilisateur_id', $utilisateur->id);

        if ($utilisateur->role === 'admin') {
            return $requete;
        }

        abort_unless($utilisateur->hasActiveRole($espace), 403);

        $reclamation = DB::table('reclamations as dossier')
            ->whereColumn('dossier.id', 'notifications.reclamation_id');

        $requete->where(function (Builder $filtre) use ($utilisateur, $reclamation) {
            $filtre->where('notifications.type', '!=', 'reclamation')
                ->orWhereNull('notifications.reclamation_id')
                ->orWhereExists((clone $reclamation)->selectRaw('1')->where('dossier.auteur_id', $utilisateur->id));
        });

        $reservation = DB::table('reservations as location')
            ->join('annonces as annonce', 'annonce.id', '=', 'location.annonce_id')
            ->join('objets as objet', 'objet.id', '=', 'annonce.objet_id')
            ->whereRaw('location.id = COALESCE((' . $reclamation->select('dossier.reservation_id')->toSql()
                . '), notifications.reservation_id)')
            ->selectRaw("CASE
                WHEN location.client_id = notifications.utilisateur_id THEN 'client'
                WHEN objet.partenaire_id = notifications.utilisateur_id THEN 'partenaire'
            END");



        if ($utilisateur->hasActiveRole('client') && $utilisateur->hasActiveRole('partenaire')) {
            return $requete->whereRaw("COALESCE((" . $reservation->toSql() . "), CASE
                WHEN notifications.type IN ('demande_reservation', 'demande_recue', 'annulation',
                    'paiement', 'paiement_en_ligne_recu', 'premium', 'premium_accepte', 'premium_refuse',
                    'premium_expiration_proche') THEN 'partenaire'
                ELSE 'client'
            END) = ?", [$espace]);
        }

        return $requete->whereRaw('COALESCE((' . $reservation->toSql() . '), ?) = ?', [$espace, $espace]);
    }
}
