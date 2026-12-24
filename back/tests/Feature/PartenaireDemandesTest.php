<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use App\Services\ConfirmationReservation;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Mail;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartenaireDemandesTest extends TestCase
{
    use DatabaseTransactions;

    private function creerUtilisateur(string $role): Utilisateur
    {
        $unique = (string) Str::uuid();

        return Utilisateur::create([
            'nom' => 'Test',
            'prenom' => ucfirst($role),
            'surnom' => $role . '_' . $unique,
            'email' => $unique . '@example.com',
            'mot_de_passe' => Hash::make('Password123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tanger',
            'role' => $role,
            'double_auth_active' => false,
        ]);
    }

    private function creerReservationPour(
        Utilisateur $partenaire,
        Utilisateur $client
    ): int {
        $categorieId = DB::table('categories')->value('id');

        $this->assertNotNull(
            $categorieId,
            'La base de test doit contenir au moins une catégorie.'
        );

        $objetId = DB::table('objets')->insertGetId([
            'partenaire_id' => $partenaire->id,
            'categorie_id' => $categorieId,
            'nom' => 'Objet demande ' . Str::random(6),
            'etat' => 'bon',
            'caution' => 100,
            'archive' => 0,
            'created_at' => now(),
        ]);

        $annonceId = DB::table('annonces')->insertGetId([
            'objet_id' => $objetId,
            'prix_par_jour' => 50,
            'ville' => 'Tanger',
            'date_dispo_debut' => now()->toDateString(),
            'date_dispo_fin' => now()->addDays(30)->toDateString(),
            'statut' => 'active',
            'created_at' => now(),
        ]);

        return DB::table('reservations')->insertGetId([
            'annonce_id' => $annonceId,
            'client_id' => $client->id,
            'date_debut' => now()->addDays(2)->toDateString(),
            'date_fin' => now()->addDays(4)->toDateString(),
            'prix_total' => 100,
            'livraison_aller' => 0,
            'livraison_retour' => 0,
            'frais_livraison' => 0,
            'statut' => 'en_attente',
            'caution_montant' => 100,
            'created_at' => now(),
        ]);
    }

    public function test_confirmation_email_et_reglement_restent_lies_a_la_meme_reservation(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $client->update(['roles' => ['partenaire', 'client']]);
        $tiers = $this->creerUtilisateur('client');
        $autrePartenaire = $this->creerUtilisateur('partenaire');
        $id = $this->creerReservationPour($partenaire, $client);
        DB::table('reservations')->where('id', $id)->update(['frais_livraison' => 40, 'mode_paiement' => 'en_ligne', 'livraison_aller' => true, 'adresse_livraison' => 'Adresse de remise convenue']);

        config(['app.frontend_url' => 'https://kritool.example']);
        $mails = \Illuminate\Support\Facades\Mail::mailer('array')->getSymfonyTransport();
        Sanctum::actingAs($partenaire);
        $demande = '/api/partenaire/demandes/' . $id;
        DB::table('codes_2fa')->insert([
            'utilisateur_id' => $partenaire->id,
            'reservation_id' => $id,
            'usage_code' => 'session_demande',
            'code_hash' => Hash::make('012345'),
            'expire_at' => now()->addSeconds(120),
        ]);
        $this->postJson($demande . '/verifier-code', ['code' => '012345'])->assertOk();
        $this->postJson($demande . '/accepter', [
            'client_id' => $tiers->id,
            'partenaire_id' => $autrePartenaire->id,
            'email' => $tiers->email,
        ])->assertOk();
        $this->getJson('/api/partenaire/demandes')->assertOk()
            ->assertJsonPath('0.total_a_payer', 240);
        $this->getJson($demande)->assertOk()
            ->assertJsonPath('reservation.total_a_payer', 240);
        $this->postJson($demande . '/accepter')->assertUnprocessable();
        $this->assertSame(1, DB::table('notifications')->where('reservation_id', $id)
            ->where('action', 'payer_reservation')->count());
        $this->assertCount(2, $mails->messages());
        $message = $mails->messages()->first()->getOriginalMessage();
        $this->assertSame($client->email, $message->getTo()[0]->getAddress());
        $this->assertStringContainsString('https://kritool.example/dashboard/payments?reservation=' . $id, $message->getHtmlBody());
        $this->assertStringContainsString('140,00 MAD', $message->getHtmlBody());
        $this->assertStringContainsString('En ligne', $message->getHtmlBody());
        $this->assertStringContainsString('Coordonnées du partenaire', $message->getHtmlBody());
        $this->assertStringContainsString($partenaire->email, $message->getHtmlBody());
        $this->assertStringNotContainsString($client->email, $message->getHtmlBody());
        $confirmationPartenaire = $mails->messages()->last()->getOriginalMessage();
        $this->assertSame($partenaire->email, $confirmationPartenaire->getTo()[0]->getAddress());
        $this->assertStringContainsString('Adresse de remise convenue', $confirmationPartenaire->getHtmlBody());
        $this->assertStringNotContainsString('Adresse de remise convenue', $message->getHtmlBody());
        $this->assertStringContainsString('https://kritool.example/partner/demandes/' . $id, $confirmationPartenaire->getHtmlBody());
        $this->assertStringContainsString($client->email, $confirmationPartenaire->getHtmlBody());
        $this->assertStringNotContainsString($partenaire->email, $confirmationPartenaire->getHtmlBody());
        app(ConfirmationReservation::class)->envoyer($id);
        $this->assertCount(2, $mails->messages());
        $this->getJson('/api/partenaire/paiements-locations')->assertOk()->assertJsonPath('attente.0.id', $id)->assertJsonCount(0, 'impayes');
        $this->getJson('/api/partenaire/paiements-locations?filtre=attente')->assertOk()
            ->assertJsonPath('data.0.id', $id)->assertJsonPath('total', 1);
        DB::table('reservations')->where('id', $id)->update(['date_fin' => now('Africa/Casablanca')->subDay()->toDateString()]);
        $this->getJson('/api/partenaire/paiements-locations?filtre=attente')->assertOk()->assertJsonPath('total', 0);
        $this->getJson('/api/partenaire/paiements-locations?filtre=impayes')->assertOk()
            ->assertJsonPath('data.0.id', $id)->assertJsonPath('total', 1);
        DB::table('reservations')->where('id', $id)->update(['date_fin' => now()->addDays(4)->toDateString()]);

        $paiement = '/api/client/reservations/' . $id . '/paiement';
        Sanctum::actingAs($tiers);
        $this->getJson($paiement)->assertNotFound();
        $this->postJson($paiement, ['cle_idempotence' => (string) Str::uuid()])->assertNotFound();
        Sanctum::actingAs($autrePartenaire);
        $this->getJson($paiement)->assertForbidden();
        $this->getJson('/api/partenaire/paiements-locations')->assertOk()->assertJsonCount(0, 'data');

        Sanctum::actingAs($client);
        $this->getJson('/api/client/dashboard')->assertOk()
            ->assertJsonPath('notifications.items.0.href', '/dashboard/payments?reservation=' . $id);
        $this->getJson($paiement)->assertOk()->assertJsonPath('total_a_payer', 240)
            ->assertJsonPath('caution', 100)->assertJsonPath('peut_payer', true);

        $requete = ['cle_idempotence' => (string) Str::uuid(), 'montant' => 1, 'partenaire_id' => $tiers->id];
        $reference = $this->postJson($paiement, $requete)->assertCreated()
            ->assertJsonPath('paiement.montant', 240)->assertJsonPath('paiement.statut', 'confirme')
            ->assertJsonPath('peut_payer', false)->json('paiement.reference_transaction');
        $this->postJson($paiement, $requete)->assertOk()->assertJsonPath('paiement.reference_transaction', $reference);
        $this->postJson($paiement, ['cle_idempotence' => (string) Str::uuid()])
            ->assertOk()->assertJsonPath('paiement.reference_transaction', $reference);
        $this->assertSame(1, DB::table('paiements')->where('reservation_id', $id)->count());

        Sanctum::actingAs($partenaire);
        $this->getJson('/api/partenaire/paiements-locations')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.reference_transaction', $reference)
            ->assertJsonPath('total_recu', 134)->assertJsonCount(0, 'impayes');
    }

    public function test_un_paiement_par_carte_couvre_le_total_en_une_seule_fois(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $id = $this->creerReservationPour($partenaire, $client);
        DB::table('reservations')->where('id', $id)->update(['statut' => 'confirmee']);
        DB::table('paiements')->insert([
            'reservation_id' => $id,
            'type_paiement' => 'location',
            'montant' => 100,
            'statut' => 'confirme',
            'reference_transaction' => 'PARTIEL-' . $id,
            'date_paiement' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        Sanctum::actingAs($client);
        $paiement = '/api/client/reservations/' . $id . '/paiement';
        $this->getJson($paiement)->assertOk()
            ->assertJsonPath('total_a_payer', 200)
            ->assertJsonPath('reste_a_payer', 100)
            ->assertJsonPath('paiement_partiel', true)
            ->assertJsonPath('peut_payer', false);
        $this->postJson($paiement, ['cle_idempotence' => (string) Str::uuid()])
            ->assertConflict();
    }

    public function test_confirmation_en_main_propre_et_relance_du_seul_destinataire_manquant(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $autrePartenaire = $this->creerUtilisateur('partenaire');
        $id = $this->creerReservationPour($partenaire, $client);
        DB::table('reservations')->where('id', $id)->update(['mode_paiement' => 'main']);
        $demande = '/api/partenaire/demandes/' . $id;
        $this->postJson($demande . '/accepter')->assertUnauthorized();
        Sanctum::actingAs($autrePartenaire);
        $this->postJson($demande . '/accepter')->assertNotFound();
        $this->getJson('/api/admin/reclamations')->assertForbidden();

        config(['app.frontend_url' => 'https://kritool.example']);
        $mails = Mail::mailer('array')->getSymfonyTransport();
        Sanctum::actingAs($partenaire);
        $this->postJson($demande . '/accepter')->assertForbidden();
        DB::table('codes_2fa')->insert([
            'utilisateur_id' => $partenaire->id,
            'reservation_id' => $id,
            'usage_code' => 'session_demande',
            'code_hash' => Hash::make('012345'),
            'expire_at' => now()->addSeconds(120),
        ]);
        $this->postJson($demande . '/verifier-code', ['code' => '012345'])->assertOk();
        $echec = true;
        Event::listen(MessageSending::class, function (MessageSending $event) use ($partenaire, &$echec) {
            if ($echec && $event->message->getTo()[0]->getAddress() === $partenaire->email) {
                $echec = false;
                throw new \RuntimeException('Envoi temporairement indisponible');
            }
        });

        $this->postJson($demande . '/accepter')->assertOk();
        $this->assertCount(1, $mails->messages());
        $emailClient = $mails->messages()->first()->getOriginalMessage();
        $this->assertSame($client->email, $emailClient->getTo()[0]->getAddress());
        $this->assertStringContainsString('https://kritool.example/dashboard/reservations', $emailClient->getHtmlBody());
        $this->assertStringContainsString($partenaire->email, $emailClient->getHtmlBody());
        $this->assertStringNotContainsString('/dashboard/payments', $emailClient->getHtmlBody());
        $this->assertDatabaseHas('emails_confirmation_reservation', [
            'reservation_id' => $id, 'partenaire_en_attente' => true,
        ]);

        $this->artisan('reservations:renvoyer-confirmations')->assertSuccessful();
        $this->assertCount(2, $mails->messages());
        $emailPartenaire = $mails->messages()->last()->getOriginalMessage();
        $this->assertSame($partenaire->email, $emailPartenaire->getTo()[0]->getAddress());
        $this->assertStringContainsString($client->email, $emailPartenaire->getHtmlBody());
        $this->assertStringContainsString('En main propre', $emailPartenaire->getHtmlBody());
        $this->assertStringContainsString($client->adresse, $emailPartenaire->getHtmlBody());
        $this->assertStringContainsString('/partner/demandes/' . $id, $emailPartenaire->getHtmlBody());
        $this->assertDatabaseHas('emails_confirmation_reservation', [
            'reservation_id' => $id, 'partenaire_en_attente' => false,
        ]);
        $this->artisan('reservations:renvoyer-confirmations')->assertSuccessful();
        $this->assertCount(2, $mails->messages());
        Sanctum::actingAs($client);
        $this->getJson('/api/client/dashboard')->assertOk()
            ->assertJsonPath('notifications.items.0.href', '/dashboard/reservations');
    }

    public function test_partenaire_liste_uniquement_les_demandes_de_ses_annonces(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $autrePartenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');

        $reservationId = $this->creerReservationPour(
            $partenaire,
            $client
        );

        $this->creerReservationPour(
            $autrePartenaire,
            $client
        );

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/demandes')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.id', $reservationId);
    }

    public function test_les_espaces_cloturent_les_locations_echues_du_compte_sans_planificateur(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $autrePartenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $echue = $this->creerReservationPour($partenaire, $client);
        $dernierJour = $this->creerReservationPour($partenaire, $client);
        $autre = $this->creerReservationPour($autrePartenaire, $client);
        $aujourdhui = now('Africa/Casablanca');
        DB::table('reservations')->whereIn('id', [$echue, $autre])->update([
            'date_debut' => $aujourdhui->copy()->subDays(2)->toDateString(),
            'date_fin' => $aujourdhui->copy()->subDay()->toDateString(),
            'statut' => 'confirmee',
        ]);
        DB::table('reservations')->where('id', $dernierJour)->update([
            'date_debut' => $aujourdhui->toDateString(),
            'date_fin' => $aujourdhui->toDateString(),
            'statut' => 'confirmee',
        ]);

        Mail::fake();
        Sanctum::actingAs($partenaire);
        $this->getJson('/api/partenaire/demandes')
            ->assertOk()
            ->assertJsonMissing(['id' => $echue])
            ->assertJsonFragment(['id' => $dernierJour, 'statut' => 'confirmee']);
        $this->assertDatabaseHas('reservations', ['id' => $echue, 'statut' => 'terminee']);
        $this->assertDatabaseHas('reservations', ['id' => $autre, 'statut' => 'confirmee']);
        $this->getJson('/api/partenaire/demandes/historique')
            ->assertOk()
            ->assertJsonPath('demandes.0.id', $echue);

        Sanctum::actingAs($client);
        $this->getJson('/api/client/dashboard')->assertOk();
        $this->assertDatabaseHas('reservations', ['id' => $autre, 'statut' => 'terminee']);
        $this->assertDatabaseHas('reservations', ['id' => $dernierJour, 'statut' => 'confirmee']);
        Mail::assertNothingSent();
    }

    public function test_partenaire_affiche_le_detail_de_sa_demande(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');

        $reservationId = $this->creerReservationPour(
            $partenaire,
            $client
        );

        Sanctum::actingAs($partenaire);

        DB::table('codes_2fa')->insert([
            'utilisateur_id' => $partenaire->id,
            'reservation_id' => $reservationId,
            'usage_code' => 'session_demande',
            'code_hash' => Hash::make('123456'),
            'expire_at' => now()->addMinutes(5),
            'essais' => 0,
            'utilise' => false,
            'created_at' => now(),
        ]);
        $this->postJson('/api/partenaire/demandes/' . $reservationId . '/verifier-code', [
            'code' => '123456',
        ])->assertOk();

        $this->getJson('/api/partenaire/demandes/' . $reservationId)
            ->assertOk()
            ->assertJsonPath('reference', 'RES-' . $reservationId)
            ->assertJsonPath('client.surnom', $client->surnom);
    }

    public function test_partenaire_ne_peut_pas_voir_demande_d_un_autre_partenaire(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $autrePartenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');

        $reservationId = $this->creerReservationPour(
            $autrePartenaire,
            $client
        );

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/demandes/' . $reservationId)
            ->assertNotFound();
    }

    public function test_un_client_ne_peut_pas_acceder_aux_demandes_partenaire(): void
    {
        $client = $this->creerUtilisateur('client');

        Sanctum::actingAs($client);

        $this->getJson('/api/partenaire/demandes')
            ->assertForbidden();
    }

    public function test_un_client_peut_annuler_une_demande_en_attente_et_le_partenaire_ne_la_voit_plus(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $autreClient = $this->creerUtilisateur('client');
        $reservationId = $this->creerReservationPour($partenaire, $client);
        $annonceId = DB::table('reservations')
            ->where('id', $reservationId)
            ->value('annonce_id');

        DB::table('notifications')->insert([
            'utilisateur_id' => $partenaire->id,
            'type' => 'demande_reservation',
            'annonce_id' => $annonceId,
            'reservation_id' => $reservationId,
            'message' => 'Nouvelle demande de réservation.',
            'lu' => 0,
            'created_at' => now(),
        ]);

        Sanctum::actingAs($autreClient);
        $this->patchJson('/api/reservations/' . $reservationId . '/annuler')
            ->assertNotFound();

        Sanctum::actingAs($client);
        $this->patchJson('/api/reservations/' . $reservationId . '/annuler')
            ->assertOk()
            ->assertJsonPath('reservation.id', $reservationId)
            ->assertJsonPath('reservation.statut', 'annulee');

        $this->assertDatabaseHas('reservations', [
            'id' => $reservationId,
            'statut' => 'annulee',
        ]);
        $this->assertDatabaseHas('annulations', [
            'reservation_id' => $reservationId,
            'motif' => 'autre',
        ]);
        $this->assertDatabaseMissing('notifications', [
            'utilisateur_id' => $partenaire->id,
            'type' => 'demande_reservation',
            'reservation_id' => $reservationId,
        ]);
        $this->assertDatabaseHas('notifications', [
            'utilisateur_id' => $partenaire->id,
            'type' => 'annulation',
            'reservation_id' => $reservationId,
        ]);

        Sanctum::actingAs($partenaire);
        $this->getJson('/api/partenaire/demandes')
            ->assertOk()
            ->assertJsonMissing(['id' => $reservationId]);

        Sanctum::actingAs($client);
        $this->getJson('/api/client/dashboard')
            ->assertOk()
            ->assertJsonPath('reservations', []);
    }

    public function test_une_reservation_qui_n_est_plus_en_attente_ne_peut_pas_etre_annulee(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $reservationId = $this->creerReservationPour($partenaire, $client);

        DB::table('reservations')
            ->where('id', $reservationId)
            ->update(['statut' => 'confirmee']);

        Sanctum::actingAs($client);
        $this->patchJson('/api/reservations/' . $reservationId . '/annuler')
            ->assertStatus(409);

        $this->assertDatabaseHas('reservations', [
            'id' => $reservationId,
            'statut' => 'confirmee',
        ]);
        $this->assertDatabaseMissing('annulations', [
            'reservation_id' => $reservationId,
        ]);
    }
}
