<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfilClientTest extends TestCase
{
    use DatabaseTransactions;

    private function creerUtilisateur(string $role = 'client'): Utilisateur
    {
        $unique = (string) Str::uuid();

        return Utilisateur::create([
            'nom' => 'Test',
            'prenom' => 'Client',
            'surnom' => $role . '_' . $unique,
            'email' => $unique . '@example.com',
            'mot_de_passe' => Hash::make('Password123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tanger',
            'role' => $role,
            'double_auth_active' => true,
        ]);
    }

    public function test_profil_client_est_bloque_sans_autorisation_2fa(): void
    {
        $client = $this->creerUtilisateur();
        Sanctum::actingAs($client);

        $this->getJson('/api/client/profile')
            ->assertForbidden()
            ->assertJsonPath('code', 'PROFIL_ACCES_EXPIRE');

        $this->patchJson('/api/client/profile', ['ville' => 'Rabat'])
            ->assertForbidden()
            ->assertJsonPath('code', 'PROFIL_ACCES_EXPIRE');
    }

    public function test_code_2fa_autorise_la_lecture_et_la_modification_du_profil_client(): void
    {
        Mail::fake();
        $client = $this->creerUtilisateur();
        Sanctum::actingAs($client);

        $this->postJson('/api/client/profile/envoyer-code')
            ->assertOk()
            ->assertJsonPath('email', $client->email);

        $codeId = DB::table('codes_2fa')
            ->where('utilisateur_id', $client->id)
            ->where('usage_code', 'profil_client')
            ->value('id');
        $this->assertNotNull($codeId);

        DB::table('codes_2fa')
            ->where('id', $codeId)
            ->update(['code_hash' => Hash::make('123456')]);

        $verification = $this->postJson('/api/client/profile/verifier-code', [
            'code' => '123456',
        ])->assertOk();

        $profilToken = $verification->json('profil_token');
        $this->assertIsString($profilToken);
        $this->assertNotEmpty($profilToken);

        $this->getJson('/api/client/profile', [
            'X-Profil-Token' => $profilToken,
        ])
            ->assertOk()
            ->assertJsonPath('profil.email', $client->email);

        $this->patchJson('/api/client/profile', [
            'ville' => 'Rabat',
        ], [
            'X-Profil-Token' => $profilToken,
        ])
            ->assertOk()
            ->assertJsonPath('profil.ville', 'Rabat');
    }

    public function test_un_partenaire_ne_peut_pas_demarrer_la_verification_du_profil_client(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        Sanctum::actingAs($partenaire);

        $this->postJson('/api/client/profile/envoyer-code')
            ->assertForbidden();
    }
}
