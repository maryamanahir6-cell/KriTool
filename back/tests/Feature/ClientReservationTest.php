<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ClientReservationTest extends TestCase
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

    private function creerAnnonce(Utilisateur $partenaire): int
    {
        $categorieId = DB::table('categories')->value('id');
        $this->assertNotNull($categorieId);

        $objetId = DB::table('objets')->insertGetId([
            'partenaire_id' => $partenaire->id,
            'categorie_id' => $categorieId,
            'nom' => 'Objet réservation ' . Str::random(6),
            'etat' => 'bon',
            'quantite' => 2,
            'caution' => 100,
            'archive' => 0,
            'created_at' => now(),
        ]);

        return DB::table('annonces')->insertGetId([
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
    }

    public function test_un_client_peut_creer_une_demande_de_reservation(): void
    {
        $client = $this->creerUtilisateur('client');
        $annonceId = $this->creerAnnonce($this->creerUtilisateur('partenaire'));
        Sanctum::actingAs($client);

        $this->postJson('/api/reservations', [
            'annonce_id' => $annonceId,
            'quantite' => 1,
            'date_debut' => now()->addDay()->toDateString(),
            'date_fin' => now()->addDays(2)->toDateString(),
            'mode_recuperation' => 'main',
            'mode_retour' => 'main',
        ])
            ->assertCreated()
            ->assertJsonPath('reservation.statut', 'en_attente');

        $this->assertDatabaseHas('reservations', [
            'annonce_id' => $annonceId,
            'client_id' => $client->id,
            'statut' => 'en_attente',
        ]);
    }

    public function test_un_visiteur_ne_peut_pas_creer_une_demande_de_reservation(): void
    {
        $this->postJson('/api/reservations', [])
            ->assertUnauthorized();
    }

    public function test_un_partenaire_sans_espace_client_ne_peut_pas_reserver(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        Sanctum::actingAs($partenaire);

        $this->postJson('/api/reservations', [])
            ->assertForbidden();
    }
}
