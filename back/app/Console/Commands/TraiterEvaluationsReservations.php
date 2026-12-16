<?php

namespace App\Console\Commands;

use App\Mail\EvaluationMail;
use App\Services\ClotureLocations;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

class TraiterEvaluationsReservations extends Command
{
    protected $signature = 'evaluations:traiter-cycle';

    protected $description = 'Clôture les locations arrivées à échéance et traite leurs évaluations';

    public function handle(ClotureLocations $cloture): int
    {
        $cloture->terminer(DB::table('reservations'));

        $this->preparerEvaluations();
        $this->envoyerDemandes();
        $this->envoyerRelances(2);
        $this->envoyerRelances(5);
        app(\App\Services\PublicationEvaluations::class)->publier();

        return self::SUCCESS;
    }

    private function preparerEvaluations(): void
    {
        $reservationIds = DB::table('reservations')
            ->where('statut', 'terminee')
            ->whereNull('evaluation_demandee_at')
            ->orderBy('id')
            ->pluck('id');

        foreach ($reservationIds as $reservationId) {
            DB::transaction(function () use ($reservationId) {
                $reservation = DB::table('reservations')
                    ->where('id', $reservationId)
                    ->lockForUpdate()
                    ->first();

                if (
                    ! $reservation
                    || $reservation->statut !== 'terminee'
                    || $reservation->evaluation_demandee_at !== null
                ) {
                    return;
                }

                $annonce = DB::table('annonces')
                    ->join('objets', 'objets.id', '=', 'annonces.objet_id')
                    ->where('annonces.id', $reservation->annonce_id)
                    ->select('objets.partenaire_id')
                    ->first();

                if (! $annonce) {
                    Log::warning('Impossible de créer les évaluations : annonce introuvable.', [
                        'reservation_id' => $reservation->id,
                    ]);

                    return;
                }

                $parties = [
                    [
                        'auteur_id' => $reservation->client_id,
                        'cible_id' => $annonce->partenaire_id,
                        'type_evaluation' => 'client_vers_partenaire',
                    ],
                    [
                        'auteur_id' => $annonce->partenaire_id,
                        'cible_id' => $reservation->client_id,
                        'type_evaluation' => 'partenaire_vers_client',
                    ],
                ];

                foreach ($parties as $partie) {
                    $exists = DB::table('evaluations')
                        ->where('reservation_id', $reservation->id)
                        ->where('auteur_id', $partie['auteur_id'])
                        ->exists();

                    if ($exists) {
                        continue;
                    }

                    DB::table('evaluations')->insert([
                        'reservation_id' => $reservation->id,
                        'auteur_id' => $partie['auteur_id'],
                        'cible_id' => $partie['cible_id'],
                        'type_evaluation' => $partie['type_evaluation'],
                        'token' => bin2hex(random_bytes(16)),
                        'date_demande' => now(),
                        'email_envoye' => false,
                        'relance_2j_envoyee' => false,
                        'relance_5j_envoyee' => false,
                        'publication_prete' => false,
                        'visible' => false,
                    ]);
                }

                DB::table('reservations')
                    ->where('id', $reservation->id)
                    ->update(['evaluation_demandee_at' => now()]);
            });
        }
    }

    private function envoyerDemandes(): void
    {
        $evaluations = $this->evaluationsPourEmail()
            ->where('evaluations.email_envoye', false)
            ->get();

        foreach ($evaluations as $evaluation) {
            $this->envoyerEmail($evaluation, null);
        }
    }

    private function envoyerRelances(int $day): void
    {
        $flag = $day === 2 ? 'relance_2j_envoyee' : 'relance_5j_envoyee';
        $evaluations = $this->evaluationsPourEmail()
            ->where('evaluations.email_envoye', true)
            ->whereNull('evaluations.date_reponse')
            ->where("evaluations.{$flag}", false)
            ->where('evaluations.date_demande', '<=', now()->subDays($day))
            ->get();

        foreach ($evaluations as $evaluation) {
            $this->envoyerEmail($evaluation, $day);
        }
    }

    private function evaluationsPourEmail()
    {
        return DB::table('evaluations')
            ->join('utilisateurs', 'utilisateurs.id', '=', 'evaluations.auteur_id')
            ->join('reservations', 'reservations.id', '=', 'evaluations.reservation_id')
            ->join('annonces', 'annonces.id', '=', 'reservations.annonce_id')
            ->join('objets', 'objets.id', '=', 'annonces.objet_id')
            ->select(
                'evaluations.id',
                'evaluations.token',
                'evaluations.date_demande',
                'evaluations.date_reponse',
                'evaluations.email_envoye',
                'evaluations.relance_2j_envoyee',
                'evaluations.relance_5j_envoyee',
                'utilisateurs.email',
                'objets.nom as objet',
            );
    }

    private function envoyerEmail(object $evaluation, ?int $reminderDay): void
    {
        DB::transaction(function () use ($evaluation, $reminderDay) {
            $courant = DB::table('evaluations')->where('id', $evaluation->id)->lockForUpdate()->first();
            $flag = match ($reminderDay) {
                2 => 'relance_2j_envoyee',
                5 => 'relance_5j_envoyee',
                default => 'email_envoye',
            };
            if (!$courant || $courant->{$flag} || $courant->date_reponse !== null) {
                return;
            }
            $frontendUrl = rtrim((string) config('app.frontend_url', 'http://localhost:5173'), '/');

            try {
                Mail::to($evaluation->email)->send(new EvaluationMail(
                    (string) $evaluation->objet,
                    $frontendUrl.'/evaluation/'.$evaluation->token,
                    $reminderDay,
                ));
            } catch (TransportExceptionInterface $exception) {
                Log::error('Échec d’envoi d’un email d’évaluation.', [
                    'evaluation_id' => $evaluation->id,
                    'reminder_day' => $reminderDay,
                    'error' => $exception->getMessage(),
                ]);

                return;
            }

            $changes = $reminderDay === null
                ? ['email_envoye' => true, 'date_demande' => now()]
                : [$flag => true];

            DB::table('evaluations')
                ->where('id', $evaluation->id)
                ->update($changes);
        });
    }
}
