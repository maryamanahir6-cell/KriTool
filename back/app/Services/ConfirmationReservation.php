<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Throwable;

class ConfirmationReservation
{
    public function envoyer(int $reservationId): void
    {
        try {
            DB::transaction(function () use ($reservationId) {
                $email = DB::table('emails_confirmation_reservation')
                    ->where('reservation_id', $reservationId)
                    ->lockForUpdate()->first();

                if (!$email || $email->envoye_at) {
                    return;
                }

                $reservation = DB::table('reservations as r')
                    ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
                    ->join('objets as o', 'o.id', '=', 'a.objet_id')
                    ->join('utilisateurs as c', 'c.id', '=', 'r.client_id')
                    ->where('r.id', $reservationId)
                    ->first(['r.*', 'o.nom as equipement', 'c.email', 'c.prenom']);

                $lien = rtrim(config('app.frontend_url'), '/')
                    . '/dashboard/payments?reservation=' . $reservationId;

                Mail::send('emails.confirmation-reservation', compact('reservation', 'lien'), function ($message) use ($reservation) {
                    $message->to($reservation->email)->subject('Votre réservation KriTool a été acceptée');
                });

                DB::table('emails_confirmation_reservation')->where('reservation_id', $reservationId)
                    ->update(['envoye_at' => now()]);
            });
        } catch (Throwable $erreur) {
            report($erreur);
        }
    }
}
