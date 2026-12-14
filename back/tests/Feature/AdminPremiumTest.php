<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminPremiumTest extends TestCase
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

    public function test_un_visiteur_ne_peut_pas_acceder_a_la_moderation_premium(): void
    {
        $this->getJson('/api/admin/premium/demandes')
            ->assertUnauthorized();
    }

    public function test_un_partenaire_ne_peut_pas_lister_ni_traiter_les_demandes_premium(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        Sanctum::actingAs($partenaire);

        $this->getJson('/api/admin/premium/demandes')
            ->assertForbidden();
        $this->getJson('/api/admin/premium/demandes/1')
            ->assertForbidden();
        $this->postJson('/api/admin/premium/demandes/1/accepter')
            ->assertForbidden();
        $this->postJson('/api/admin/premium/demandes/1/refuser', [
            'motif_refus' => 'Motif de test',
        ])->assertForbidden();
    }
}
