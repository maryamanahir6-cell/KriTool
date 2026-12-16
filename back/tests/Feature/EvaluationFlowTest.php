<?php

namespace Tests\Feature;

use App\Mail\EvaluationMail;
use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Tests\TestCase;

class EvaluationFlowTest extends TestCase
{
    use DatabaseTransactions;

    protected function tearDown(): void
    {
        Date::setTestNow();
        parent::tearDown();
    }

    private function creerUtilisateur(string $role): Utilisateur
    {
        $unique = (string) Str::uuid();

        return Utilisateur::create([
            'nom' => 'Test',
            'prenom' => ucfirst($role),
            'surnom' => $role.'_'.$unique,
            'email' => $unique.'@example.com',
            'mot_de_passe' => bcrypt('Password123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tanger',
            'role' => $role,
            'double_auth_active' => false,
        ]);
    }

    private function creerReservationTerminee(
        string $statut = 'terminee',
        string $categorie = 'Perceuses et visseuses'
    ): array
    {
        $client = $this->creerUtilisateur('client');
        $partenaire = $this->creerUtilisateur('partenaire');
        $categorieId = DB::table('categories')
            ->where('nom', $categorie)
            ->value('id');

        if (! $categorieId) {
            $categorieId = DB::table('categories')->insertGetId([
                'nom' => $categorie,
                'description' => 'Catégorie de test',
                'icone' => 'test.svg',
            ]);
        }

        $this->assertNotNull($categorieId);

        $objetId = DB::table('objets')->insertGetId([
            'partenaire_id' => $partenaire->id,
            'categorie_id' => $categorieId,
            'nom' => 'Perceuse test '.Str::random(6),
            'etat' => 'bon',
            'caution' => 100,
            'archive' => false,
            'created_at' => now(),
        ]);
        $annonceId = DB::table('annonces')->insertGetId([
            'objet_id' => $objetId,
            'prix_par_jour' => 50,
            'ville' => 'Tanger',
            'date_dispo_debut' => now()->subDays(10)->toDateString(),
            'date_dispo_fin' => now()->addDays(10)->toDateString(),
            'statut' => 'active',
            'created_at' => now(),
        ]);
        $reservationId = DB::table('reservations')->insertGetId([
            'annonce_id' => $annonceId,
            'client_id' => $client->id,
            'date_debut' => now()->subDays(3)->toDateString(),
            'date_fin' => now()->subDay()->toDateString(),
            'date_retour' => $statut === 'terminee' ? now()->subDay() : null,
            'etat_retour' => $statut === 'terminee' ? 'conforme' : null,
            'prix_total' => 100,
            'livraison_aller' => false,
            'livraison_retour' => false,
            'frais_livraison' => 0,
            'statut' => $statut,
            'caution_montant' => 100,
            'created_at' => now(),
        ]);

        return compact('client', 'partenaire', 'reservationId', 'annonceId');
    }

    public function test_api_sert_le_formulaire_client_pour_toutes_les_categories_configurees(): void
    {
        Date::setTestNow('2026-12-20 12:00:00');

        foreach (array_keys(config('evaluations.client_vers_partenaire.categories')) as $categorie) {
            $reservation = $this->creerReservationTerminee('terminee', $categorie);
            $token = bin2hex(random_bytes(16));

            DB::table('evaluations')->insert([
                'reservation_id' => $reservation['reservationId'],
                'auteur_id' => $reservation['client']->id,
                'cible_id' => $reservation['partenaire']->id,
                'type_evaluation' => 'client_vers_partenaire',
                'token' => $token,
                'date_demande' => now(),
                'relance_envoyee' => false,
                'visible' => false,
                'email_envoye' => true,
                'relance_2j_envoyee' => false,
                'relance_5j_envoyee' => false,
            ]);

            $this->getJson('/api/evaluations/'.$token)
                ->assertOk()
                ->assertJsonPath('evaluation.type', 'client_vers_partenaire')
                ->assertJsonPath('evaluation.categorie', $categorie)
                ->assertJsonCount(5, 'evaluation.criteres');

            $partnerToken = bin2hex(random_bytes(16));
            DB::table('evaluations')->insert([
                'reservation_id' => $reservation['reservationId'],
                'auteur_id' => $reservation['partenaire']->id,
                'cible_id' => $reservation['client']->id,
                'type_evaluation' => 'partenaire_vers_client',
                'token' => $partnerToken,
                'date_demande' => now(),
                'relance_envoyee' => false,
                'visible' => false,
                'email_envoye' => true,
                'relance_2j_envoyee' => false,
                'relance_5j_envoyee' => false,
            ]);

            $this->getJson('/api/evaluations/'.$partnerToken)
                ->assertOk()
                ->assertJsonPath('evaluation.type', 'partenaire_vers_client')
                ->assertJsonPath('evaluation.categorie', $categorie)
                ->assertJsonCount(4, 'evaluation.criteres');
        }
    }

    private function formulairePour(int $reservationId, string $type): object
    {
        return DB::table('evaluations')
            ->where('reservation_id', $reservationId)
            ->where('type_evaluation', $type)
            ->firstOrFail();
    }

    private function envoyerReponse(string $token): void
    {
        $formulaire = $this->getJson('/api/evaluations/'.$token)
            ->assertOk()
            ->json('evaluation');
        $reponses = [];
        foreach ($formulaire['criteres'] as $critere) {
            $reponses[$critere['code']] = $critere['options'][0]['code'];
        }

        $payload = [
            'note_personne' => 5,
            'commentaire_personne' => 'Très bonne expérience.',
            'reponses' => $reponses,
        ];
        if ($formulaire['type'] === 'client_vers_partenaire') {
            $payload['note_objet'] = 5;
            $payload['commentaire_objet'] = 'Objet conforme et en bon état.';
        }

        $this->postJson('/api/evaluations/'.$token, $payload)->assertOk();
    }

    private function mailsPourReservation(array $reservation): \Illuminate\Support\Collection
    {
        return Mail::sent(EvaluationMail::class, fn (EvaluationMail $mail) =>
            $mail->hasTo($reservation['client']->email) || $mail->hasTo($reservation['partenaire']->email)
        );
    }

    public function test_la_commande_envoie_deux_liens_uniques_et_sert_les_criteres_attendus(): void
    {
        Date::setTestNow('2026-12-20 12:00:00');
        Mail::fake();
        $reservation = $this->creerReservationTerminee();

        Artisan::call('evaluations:traiter-cycle');
        Artisan::call('evaluations:traiter-cycle');

        $this->assertSame(
            2,
            DB::table('evaluations')->where('reservation_id', $reservation['reservationId'])->count()
        );
        $this->assertCount(2, $this->mailsPourReservation($reservation));
        foreach ($this->mailsPourReservation($reservation) as $mail) {
            $this->assertStringContainsString('/evaluation/', $mail->evaluationUrl);
        }

        $this->getJson('/api/evaluations/'.$this->formulairePour(
            $reservation['reservationId'],
            'client_vers_partenaire'
        )->token)
            ->assertOk()
            ->assertJsonPath('evaluation.type', 'client_vers_partenaire')
            ->assertJsonCount(5, 'evaluation.criteres');

        $this->getJson('/api/evaluations/'.$this->formulairePour(
            $reservation['reservationId'],
            'partenaire_vers_client'
        )->token)
            ->assertOk()
            ->assertJsonPath('evaluation.type', 'partenaire_vers_client')
            ->assertJsonCount(4, 'evaluation.criteres');
    }

    public function test_les_reponses_sont_visibles_apres_les_deux_reponses(): void
    {
        Date::setTestNow('2026-12-20 12:00:00');
        Mail::fake();
        $reservation = $this->creerReservationTerminee();
        Artisan::call('evaluations:traiter-cycle');

        $clientEvaluation = $this->formulairePour(
            $reservation['reservationId'],
            'client_vers_partenaire'
        );
        $partnerEvaluation = $this->formulairePour(
            $reservation['reservationId'],
            'partenaire_vers_client'
        );

        $this->envoyerReponse($clientEvaluation->token);
        $this->assertSame(
            0,
            (int) DB::table('evaluations')->where('id', $clientEvaluation->id)->value('publication_prete')
        );
        $this->assertSame(
            0,
            (int) DB::table('evaluations')->where('id', $clientEvaluation->id)->value('visible')
        );

        $this->envoyerReponse($partnerEvaluation->token);
        $this->assertSame(
            2,
            DB::table('evaluations')
                ->where('reservation_id', $reservation['reservationId'])
                ->where('publication_prete', true)
                ->count()
        );
        $this->assertSame(
            2,
            DB::table('evaluations')
                ->where('reservation_id', $reservation['reservationId'])
                ->where('visible', true)
                ->count()
        );
        Artisan::call('evaluations:traiter-cycle');

        $this->assertSame(
            2,
            DB::table('evaluations')
                ->where('reservation_id', $reservation['reservationId'])
                ->where('publication_prete', true)
                ->count()
        );
        $this->assertSame(
            9,
            DB::table('reponses_evaluation')
                ->whereIn('evaluation_id', [$clientEvaluation->id, $partnerEvaluation->id])
                ->count()
        );
        $this->assertSame(
            'Très bonne expérience.',
            DB::table('evaluations')->where('id', $clientEvaluation->id)->value('commentaire')
        );
        $this->assertSame(
            'Objet conforme et en bon état.',
            DB::table('evaluations')->where('id', $clientEvaluation->id)->value('commentaire_objet')
        );

        $this->postJson('/api/evaluations/'.$clientEvaluation->token, [])
            ->assertStatus(409);
    }

    public function test_une_reponse_seule_devient_visible_sept_jours_apres_le_retour(): void
    {
        Date::setTestNow('2026-12-20 12:00:00');
        Mail::fake();
        $reservation = $this->creerReservationTerminee();
        Artisan::call('evaluations:traiter-cycle');

        $clientEvaluation = $this->formulairePour(
            $reservation['reservationId'],
            'client_vers_partenaire'
        );
        $this->envoyerReponse($clientEvaluation->token);

        Date::setTestNow('2026-12-26 11:59:59');
        Artisan::call('evaluations:traiter-cycle');
        $this->assertSame(0, (int) DB::table('evaluations')->where('id', $clientEvaluation->id)->value('visible'));
        Date::setTestNow('2026-12-26 12:00:00');
        Artisan::call('evaluations:traiter-cycle');
        Artisan::call('evaluations:traiter-cycle');

        $this->assertSame(
            1,
            (int) DB::table('evaluations')->where('id', $clientEvaluation->id)->value('publication_prete')
        );
        $this->assertSame(
            1,
            (int) DB::table('evaluations')->where('id', $clientEvaluation->id)->value('visible')
        );
    }

    public function test_relances_j2_et_j5_sont_idempotentes_et_excluent_les_repondants(): void
    {
        Date::setTestNow('2026-12-20 12:00:00');
        Mail::fake();
        $reservation = $this->creerReservationTerminee();
        Artisan::call('evaluations:traiter-cycle');
        $clientEvaluation = $this->formulairePour(
            $reservation['reservationId'],
            'client_vers_partenaire'
        );
        $this->envoyerReponse($clientEvaluation->token);

        Date::setTestNow('2026-12-21 12:00:00');
        Artisan::call('evaluations:traiter-cycle');
        $partnerEvaluation = $this->formulairePour(
            $reservation['reservationId'],
            'partenaire_vers_client'
        );
        $this->assertSame(0, (int) $partnerEvaluation->relance_2j_envoyee);
        $this->assertSame(0, (int) $partnerEvaluation->relance_5j_envoyee);
        $this->assertSame(2, $this->mailsPourReservation($reservation)->count());

        Date::setTestNow('2026-12-22 12:00:00');
        Artisan::call('evaluations:traiter-cycle');
        Artisan::call('evaluations:traiter-cycle');
        $partnerEvaluation = $this->formulairePour($reservation['reservationId'], 'partenaire_vers_client');
        $this->assertSame(1, (int) $partnerEvaluation->relance_2j_envoyee);
        $this->assertSame(0, (int) DB::table('evaluations')
            ->where('id', $clientEvaluation->id)
            ->value('relance_2j_envoyee'));
        $this->assertSame(3, $this->mailsPourReservation($reservation)->count());
        $this->assertSame(
            [2],
            $this->mailsPourReservation($reservation)
                ->pluck('reminderDay')
                ->filter()
                ->values()
                ->all()
        );

        Date::setTestNow('2026-12-24 12:00:00');
        Artisan::call('evaluations:traiter-cycle');
        $partnerEvaluation = $this->formulairePour($reservation['reservationId'], 'partenaire_vers_client');
        $this->assertSame(0, (int) $partnerEvaluation->relance_5j_envoyee);
        $this->assertSame(3, $this->mailsPourReservation($reservation)->count());

        Date::setTestNow('2026-12-25 12:00:00');
        Artisan::call('evaluations:traiter-cycle');
        Artisan::call('evaluations:traiter-cycle');
        $partnerEvaluation = $this->formulairePour($reservation['reservationId'], 'partenaire_vers_client');
        $this->assertSame(1, (int) DB::table('evaluations')
            ->where('id', $partnerEvaluation->id)
            ->value('relance_5j_envoyee'));
        $this->assertSame(0, (int) DB::table('evaluations')
            ->where('id', $clientEvaluation->id)
            ->value('relance_5j_envoyee'));
        $this->assertSame(4, $this->mailsPourReservation($reservation)->count());
        $this->assertSame(
            [2, 5],
            $this->mailsPourReservation($reservation)
                ->pluck('reminderDay')
                ->filter()
                ->values()
                ->all()
        );
    }

    public function test_une_reservation_confirmee_se_termine_apres_sa_date_de_fin_et_declenche_les_evaluations(): void
    {
        Date::setTestNow('2026-12-20 12:00:00');
        Mail::fake();
        $reservation = $this->creerReservationTerminee('confirmee');
        $confirmee = $reservation['reservationId'];
        $enAttente = $this->creerReservationTerminee('en_attente')['reservationId'];
        DB::table('reservations')->where('id', $confirmee)->update(['date_fin' => '2026-12-20']);

        $this->artisan('evaluations:traiter-cycle')->assertSuccessful();

        $this->assertDatabaseHas('reservations', ['id' => $confirmee, 'statut' => 'confirmee']);
        $this->assertDatabaseMissing('evaluations', ['reservation_id' => $confirmee]);
        $this->assertCount(0, $this->mailsPourReservation($reservation));

        Date::setTestNow('2026-12-21 12:00:00');
        $this->artisan('evaluations:traiter-cycle')->assertSuccessful();
        $this->artisan('evaluations:traiter-cycle')->assertSuccessful();

        $this->assertDatabaseHas('reservations', [
            'id' => $confirmee,
            'statut' => 'terminee',
            'date_retour' => null,
            'etat_retour' => null,
            'cloturee_automatiquement_at' => now()->toDateTimeString(),
        ]);
        $this->assertSame(2, DB::table('evaluations')->where('reservation_id', $confirmee)->count());
        $this->assertCount(2, $this->mailsPourReservation($reservation));
        $this->assertDatabaseHas('reservations', ['id' => $enAttente, 'statut' => 'en_attente']);
        $this->assertDatabaseMissing('evaluations', ['reservation_id' => $enAttente]);
    }

    public function test_une_option_invalide_est_refusee_sans_enregistrer_la_reponse(): void
    {
        Date::setTestNow('2026-12-20 12:00:00');
        Mail::fake();
        $reservation = $this->creerReservationTerminee();
        Artisan::call('evaluations:traiter-cycle');
        $evaluation = $this->formulairePour(
            $reservation['reservationId'],
            'client_vers_partenaire'
        );

        $form = $this->getJson('/api/evaluations/'.$evaluation->token)->assertOk()->json('evaluation');
        $reponses = [];
        foreach ($form['criteres'] as $critere) {
            $reponses[$critere['code']] = $critere['options'][0]['code'];
        }
        $firstCriterion = $form['criteres'][0];
        $reponses[$firstCriterion['code']] = 'option_invalide';

        $this->postJson('/api/evaluations/'.$evaluation->token, [
            'note_objet' => 5,
            'note_personne' => 5,
            'commentaire_objet' => 'Objet conforme.',
            'commentaire_personne' => 'Bonne expérience.',
            'reponses' => $reponses,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('reponses.'.$firstCriterion['code']);

        $this->assertNull(
            DB::table('evaluations')->where('id', $evaluation->id)->value('date_reponse')
        );
    }
}
