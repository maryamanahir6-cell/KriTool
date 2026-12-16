<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Throwable;

class ConfirmationReservation
{
    public function envoyer(int $reservationId): void
    {
        $this->envoyerPour($reservationId, false);
        $this->envoyerPour($reservationId, true);
    }

    private function envoyerPour(int $reservationId, bool $pourPartenaire): void
    {
        try {
            DB::transaction(function () use ($reservationId, $pourPartenaire) {
                $suivi = DB::table('emails_confirmation_reservation')
                    ->where('reservation_id', $reservationId)
                    ->lockForUpdate()
                    ->first();

                if (!$suivi || ($pourPartenaire ? !$suivi->partenaire_en_attente : $suivi->envoye_at)) {
                    return;
                }

                $reservation = DB::table('reservations as r')
                    ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
                    ->join('objets as o', 'o.id', '=', 'a.objet_id')
                    ->join('utilisateurs as c', 'c.id', '=', 'r.client_id')
                    ->join('utilisateurs as p', 'p.id', '=', 'o.partenaire_id')
                    ->where('r.id', $reservationId)
                    ->first([
                        'r.id', 'r.date_debut', 'r.date_fin', 'r.prix_total',
                        'r.frais_livraison', 'r.caution_montant', 'r.mode_paiement', 'r.adresse_livraison', 'r.livraison_aller', 'r.livraison_retour',
                        'o.nom as equipement',
                        'c.email as client_email', 'c.prenom as client_prenom',
                        'c.nom as client_nom', 'c.telephone as client_telephone', 'c.adresse as client_adresse',
                        'p.email as partenaire_email', 'p.prenom as partenaire_prenom',
                        'p.nom as partenaire_nom', 'p.telephone as partenaire_telephone',
                    ]);

                if (!$reservation) {
                    return;
                }

                $destinataire = $pourPartenaire ? 'partenaire' : 'client';
                $contact = $pourPartenaire ? 'client' : 'partenaire';
                $email = $reservation->{$destinataire . '_email'};
                $prenom = $reservation->{$destinataire . '_prenom'};
                $livraison = $reservation->livraison_aller || $reservation->livraison_retour;
                $coordonnees = [
                    'nom' => trim($reservation->{$contact . '_prenom'} . ' ' . $reservation->{$contact . '_nom'}),
                    'email' => $reservation->{$contact . '_email'},
                    'telephone' => $reservation->{$contact . '_telephone'},
                    'adresse' => $pourPartenaire ? (($livraison ? $reservation->adresse_livraison : null) ?: $reservation->client_adresse) : null,
                    'libelle_adresse' => $livraison && $reservation->adresse_livraison ? 'Adresse de livraison' : 'Adresse du client',
                ];
                $enMainPropre = $reservation->mode_paiement === 'main';
                $chemin = $pourPartenaire
                    ? '/partner/demandes/' . $reservationId
                    : ($enMainPropre ? '/dashboard/reservations' : '/dashboard/payments?reservation=' . $reservationId);
                $lien = rtrim(config('app.frontend_url'), '/') . $chemin;
                $sujet = $pourPartenaire
                    ? 'Vous avez confirmé une réservation KriTool'
                    : 'Votre réservation KriTool a été acceptée';

                Mail::send('emails.confirmation-reservation', compact(
                    'reservation', 'lien', 'prenom', 'coordonnees', 'enMainPropre', 'pourPartenaire'
                ), fn ($message) => $message->to($email)->subject($sujet));

                DB::table('emails_confirmation_reservation')->where('reservation_id', $reservationId)
                    ->update($pourPartenaire ? ['partenaire_en_attente' => false] : ['envoye_at' => now()]);
            });
        } catch (Throwable $erreur) {
            report($erreur);
        }
    }
}
