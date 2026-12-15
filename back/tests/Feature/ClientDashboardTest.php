<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Illuminate\Support\Str;

class ClientDashboardTest extends TestCase
{
    use DatabaseTransactions;

    private function creerUtilisateur(string $role): Utilisateur
    {
        $id = Str::uuid();

        return Utilisateur::create([
            'nom' => 'Test',
            'prenom' => 'Sara',
            'surnom' => 'test_' . $id,
            'email' => $id . '@example.com',
            'mot_de_passe' => Hash::make('Password123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tetouan',
            'role' => $role,
            'double_auth_active' => false,
        ]);
    }

    // 1. Un visiteur ne peut pas accéder au dashboard
    public function test_dashboard_refuse_un_visiteur(): void
    {
        $response = $this->getJson('/api/client/dashboard');

        $response->assertStatus(401);
    }

    // 2. Un partenaire ne peut pas accéder au dashboard client
    public function test_dashboard_refuse_un_partenaire(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');

        Sanctum::actingAs($partenaire);

        $response = $this->getJson('/api/client/dashboard');

        $response->assertStatus(403);
    }

    // 3. Le client accède correctement à son dashboard
    public function test_dashboard_client_reussi(): void
    {
        $client = $this->creerUtilisateur('client');

        Sanctum::actingAs($client);

        $response = $this->getJson('/api/client/dashboard');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'user' => [
                    'name',
                    'firstName',
                    'initials',
                ],
                'notifications' => [
                    'unreadCount',
                    'items',
                ],
                'stats',
                'progress',
                'recentActivity',
                'reservations',
            ]);
    }

    public function test_dashboard_retour_utilise_une_url_relative_pour_la_photo(): void
    {
        $client = $this->creerUtilisateur('client');
        $partenaire = $this->creerUtilisateur('partenaire');
        $categorieId = DB::table('categories')->value('id');

        $this->assertNotNull($categorieId);

        $objetId = DB::table('objets')->insertGetId([
            'partenaire_id' => $partenaire->id,
            'categorie_id' => $categorieId,
            'nom' => 'Objet avec photo',
            'etat' => 'bon',
            'quantite' => 1,
            'caution' => 100,
            'photo' => 'objets/10/photo.jpg',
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
        DB::table('reservations')->insert([
            'annonce_id' => $annonceId,
            'client_id' => $client->id,
            'quantite' => 1,
            'date_debut' => now()->toDateString(),
            'date_fin' => now()->addDays(2)->toDateString(),
            'prix_total' => 100,
            'statut' => 'confirmee',
            'caution_montant' => 0,
            'caution_statut' => 'a_remettre',
            'created_at' => now(),
        ]);

        Sanctum::actingAs($client);

        $this->getJson('/api/client/dashboard')
            ->assertOk()
            ->assertJsonPath('activeRentals.0.imageUrl', '/storage/objets/10/photo.jpg');
    }

    // 4. Vérifier les statistiques et notifications
    public function test_dashboard_affiche_les_statistiques(): void
    {
        $client = $this->creerUtilisateur('client');

        $annonceId = DB::table('annonces')->value('id');

        $this->assertNotNull($annonceId);

        DB::table('reservations')->insert([
            'annonce_id' => $annonceId,
            'client_id' => $client->id,
            'quantite' => 1,
            'date_debut' => now()->toDateString(),
            'date_fin' => now()->addDays(2)->toDateString(),
            'prix_total' => 100,
            'statut' => 'en_attente',
            'caution_montant' => 0,
            'caution_statut' => 'a_remettre',
            'created_at' => now(),
        ]);

        DB::table('notifications')->insert([
            'utilisateur_id' => $client->id,
            'type' => 'annonce',
            'message' => 'Nouvelle annonce disponible',
            'lu' => 0,
            'created_at' => now(),
        ]);

        Sanctum::actingAs($client);

        $response = $this->getJson('/api/client/dashboard');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'reservations' => [[
                    'id',
                    'annonce_id',
                    'date_debut',
                    'date_fin',
                    'statut',
                    'livraison_aller',
                    'livraison_retour',
                    'prix_total',
                    'frais_livraison',
                    'caution_montant',
                    'objet_nom',
                    'partenaire_prenom',
                    'partenaire_nom',
                ]],
            ])
            ->assertJsonPath('stats.0.value', 1)
            ->assertJsonPath('stats.1.value', 1)
            ->assertJsonPath('notifications.unreadCount', 1)
<<<<<<< HEAD
            ->assertJsonPath('reservations.0.id', $reservationId)
            ->assertJsonPath('reservations.0.annonce_id', $annonceId)
=======
>>>>>>> 26c0e64411c5794c9e08c91975fd5a206323a799
            ->assertJsonPath('reservations.0.statut', 'en_attente');
    }
}
