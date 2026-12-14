<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartenairePremiumTest extends TestCase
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

    public function test_un_client_ne_peut_pas_utiliser_les_routes_premium_partenaire(): void
    {
        $client = $this->creerUtilisateur('client');
        $annonce = DB::table('annonces')->first(['id']);
        $this->assertNotNull($annonce);
        Sanctum::actingAs($client);

        $this->getJson('/api/partenaire/annonces/' . $annonce->id . '/premium')
            ->assertForbidden();
    }

    public function test_un_partenaire_ne_peut_pas_acceder_au_premium_d_une_annonce_etrangere(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $annonce = DB::table('annonces')->first(['id']);
        $this->assertNotNull($annonce);
        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/annonces/' . $annonce->id . '/premium')
            ->assertForbidden();
    }

    public function test_le_paiement_premium_simule_est_indisponible_si_la_simulation_est_desactivee(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        Sanctum::actingAs($partenaire);
        config(['services.premium.simulation' => false]);

        $this->getJson('/api/partenaire/demandes-premium/1/paiement')
            ->assertNotFound();
    }
}
