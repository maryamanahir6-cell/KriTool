<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReservationCancellationTest extends TestCase
{
    use DatabaseTransactions;

    private function creerUtilisateur(string $role, array $roles = []): Utilisateur
    {
        $unique = (string) Str::uuid();

        return Utilisateur::create([
            'nom' => 'Test',
            'prenom' => 'Client',
            'surnom' => 'client_' . $unique,
            'email' => $unique . '@example.com',
            'mot_de_passe' => Hash::make('Password123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tanger',
            'role' => $role,
            'roles' => $roles ?: [$role],
            'double_auth_active' => false,
        ]);
    }

    private function creerReservation(Utilisateur $partenaire, Utilisateur $client): int
    {
        $categorieId = DB::table('categories')->value('id');
        $this->assertNotNull($categorieId);

        $objetId = DB::table('objets')->insertGetId([
            'partenaire_id' => $partenaire->id,
            'categorie_id' => $categorieId,
            'nom' => 'Objet test ' . Str::random(6),
            'etat' => 'bon',
            'quantite' => 1,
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
            'livraison_possible' => 0,
            'frais_livraison' => 0,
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
            'statut' => 'en_attente',
            'caution_montant' => 100,
            'created_at' => now(),
        ]);
    }

    public function test_client_workspace_can_cancel_its_pending_reservation_while_partner_workspace_is_active(): void
    {
        $client = $this->creerUtilisateur('partenaire', ['client', 'partenaire']);
        $partenaire = $this->creerUtilisateur('partenaire');
        $reservationId = $this->creerReservation($partenaire, $client);

        Sanctum::actingAs($client);

        $this->patchJson("/api/reservations/{$reservationId}/annuler")
            ->assertOk()
            ->assertJsonPath('reservation.statut', 'annulee');

        $this->assertDatabaseHas('reservations', [
            'id' => $reservationId,
            'statut' => 'annulee',
        ]);
    }

    public function test_client_cannot_cancel_another_clients_pending_reservation(): void
    {
        $client = $this->creerUtilisateur('client');
        $autreClient = $this->creerUtilisateur('client');
        $partenaire = $this->creerUtilisateur('partenaire');
        $reservationId = $this->creerReservation($partenaire, $client);

        Sanctum::actingAs($autreClient);

        $this->patchJson("/api/reservations/{$reservationId}/annuler")
            ->assertNotFound();

        $this->assertDatabaseHas('reservations', [
            'id' => $reservationId,
            'statut' => 'en_attente',
        ]);
    }
}
