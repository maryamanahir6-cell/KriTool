<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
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
            'quantite' => 2,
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
            'quantite' => 1,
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

    public function test_refus_demande_affiche_le_motif_et_redirige_vers_ses_reservations(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $reservationId = $this->creerReservationPour($partenaire, $client);
        $message = 'Votre demande de réservation a été refusée.';

        Sanctum::actingAs($partenaire);

        $this->patchJson('/api/partenaire/demandes/' . $reservationId . '/refuser', [
            'motif_refus' => 'Indisponible',
        ])->assertForbidden()->assertJsonPath('code', 'VERIFICATION_NECESSAIRE');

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

        $this->patchJson('/api/partenaire/demandes/' . $reservationId . '/refuser', [
            'motif_refus' => 'Indisponible',
        ])->assertOk();

        Sanctum::actingAs($client);

        $this->getJson('/api/client/dashboard')
            ->assertOk()
            ->assertJsonPath('notifications.items.0.title', 'Réservation mise à jour')
            ->assertJsonPath('notifications.items.0.message', $message)
            ->assertJsonPath('notifications.items.0.notificationId', DB::table('notifications')
                ->where('reservation_id', $reservationId)
                ->where('type', 'reservation')
                ->value('id'))
            ->assertJsonPath('notifications.items.0.href', '/dashboard/reservations?statut=refusee')
            ->assertJsonPath('reservations.0.statut', 'refusee')
            ->assertJsonPath('reservations.0.motif_refus', 'Indisponible');
    }

    public function test_accepter_une_demande_deja_traitee_renvoie_un_code_metier(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $reservationId = $this->creerReservationPour($partenaire, $client);

        DB::table('reservations')
            ->where('id', $reservationId)
            ->update(['statut' => 'confirmee']);

        Sanctum::actingAs($partenaire);

        $this->postJson('/api/partenaire/demandes/' . $reservationId . '/accepter', [
            'code' => '123456',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('code', 'DEMANDE_DEJA_TRAITEE');
    }

    public function test_code_expire_pour_une_demande_renvoie_un_code_metier(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $reservationId = $this->creerReservationPour($partenaire, $client);

        DB::table('codes_2fa')->insert([
            'utilisateur_id' => $partenaire->id,
            'reservation_id' => $reservationId,
            'usage_code' => 'session_demande',
            'code_hash' => Hash::make('123456'),
            'expire_at' => now()->subMinute(),
            'essais' => 0,
            'utilise' => false,
            'created_at' => now()->subMinutes(3),
        ]);

        Sanctum::actingAs($partenaire);

        $this->postJson('/api/partenaire/demandes/' . $reservationId . '/verifier-code', [
            'code' => '123456',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('code', 'CODE_EXPIRE');
    }

    public function test_annulation_client_cree_une_notification_et_retire_la_demande_des_listes(): void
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
