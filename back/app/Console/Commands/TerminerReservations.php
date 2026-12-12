<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class TerminerReservations extends Command
{
    protected $signature = 'reservations:terminer';
    protected $description = 'Terminer automatiquement les réservations arrivées à leur date de fin';

    public function handle(): int
    {
        $reservations = DB::table('reservations as r')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('utilisateurs as c', 'c.id', '=', 'r.client_id')
            ->join('utilisateurs as p', 'p.id', '=', 'o.partenaire_id')
            ->where('r.statut', 'confirmee')
            ->whereDate('r.date_fin', '<=', today())
            ->select(
                'r.id',
                'r.client_id',
                'c.email as email_client',
                'c.surnom as client',
                'p.id as partenaire_id',
                'p.email as email_partenaire',
                'p.surnom as partenaire',
                'o.nom as objet'
            )
            ->get();

        foreach ($reservations as $reservation) {
            DB::transaction(function () use ($reservation) {
                $modifie = DB::table('reservations')
                    ->where('id', $reservation->id)
                    ->where('statut', 'confirmee')
                    ->update(['statut' => 'terminee']);

                if (!$modifie) {
                    return;
                }

                $this->creerEvaluation(
                    $reservation->id,
                    $reservation->client_id,
                    $reservation->partenaire_id,
                    'client_vers_partenaire',
                    $reservation->email_client,
                    $reservation->client,
                    $reservation->objet
                );

                $this->creerEvaluation(
                    $reservation->id,
                    $reservation->partenaire_id,
                    $reservation->client_id,
                    'partenaire_vers_client',
                    $reservation->email_partenaire,
                    $reservation->partenaire,
                    $reservation->objet
                );
            });
        }

        $this->info($reservations->count() . ' réservation(s) traitée(s).');

        return self::SUCCESS;
    }

    private function creerEvaluation(
        int $reservationId,
        int $auteurId,
        int $cibleId,
        string $type,
        string $email,
        string $prenom,
        string $objet
    ): void {
        $token = Str::random(32);

        $inseree = DB::table('evaluations')->insertOrIgnore([
            'reservation_id' => $reservationId,
            'auteur_id' => $auteurId,
            'cible_id' => $cibleId,
            'type_evaluation' => $type,
            'token' => $token,
            'date_demande' => now(),
            'visible' => 0,
            'relance_envoyee' => 0,
        ]);

        if (!$inseree) {
            return;
        }

        $url = rtrim(config('app.frontend_url'), '/')
            . '/evaluation/' . $token;

        try {
            Mail::raw(
                "Bonjour {$prenom},\n\n"
                . "La réservation de l'objet « {$objet} » est terminée.\n"
                . "Merci de prendre quelques instants pour donner votre avis :\n\n"
                . "{$url}\n\n"
                . "Merci d'utiliser KriTool.",
                function ($message) use ($email) {
                    $message->to($email)
                        ->subject('KriTool - Formulaire d’évaluation');
                }
            );
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
