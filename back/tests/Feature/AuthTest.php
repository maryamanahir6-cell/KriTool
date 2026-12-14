<?php
namespace Tests\Feature;
use Tests\TestCase;
use App\Models\Utilisateur;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Foundation\Testing\DatabaseTransactions;

class AuthTest extends TestCase
{
    use DatabaseTransactions;

    // Creer un utilisateur pour les tests
    private function creerUtilisateur(array $donnees = []): Utilisateur
    {
        $identifiant = bin2hex(random_bytes(4));

        return Utilisateur::create(array_merge([
            'nom' => 'Test',
            'prenom' => 'Utilisateur',
            'surnom' => 'test_' . $identifiant,
            'email' => 'test_' . $identifiant . '@example.com',
            'mot_de_passe' => Hash::make('Password123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tetouan',
            'role' => 'client',
            'double_auth_active' => false,
        ], $donnees));
    }

   
    public function test_inscription_reussie(): void
    {
        $identifiant = bin2hex(random_bytes(4));
        $email = 'nouveau_' . $identifiant . '@example.com';
        $surnom = 'Sara_' . $identifiant;

        $response = $this->postJson('/api/inscription', [
            'nom' => 'Alami',
            'prenom' => 'Sara',
            'surnom' => $surnom,
            'email' => $email,
            'mot_de_passe' => 'Password123',
            'mot_de_passe_confirmation' => 'Password123',
            'telephone' => '0612345678',
            'adresse' => 'Rue de test',
            'ville' => 'Tetouan',
            'role' => 'client',
        ]);

        $response->assertStatus(201);

        $this->assertDatabaseHas('utilisateurs', [
            'email' => $email,
            'surnom' => $surnom,
        ]);

        $idUtilisateur = DB::table('utilisateurs')
            ->where('email', $email)
            ->value('id');

        $this->assertDatabaseHas('codes_2fa', [
            'utilisateur_id' => $idUtilisateur,
        ]);
    }

    // 2. Inscription avec donnees invalides
    public function test_inscription_avec_donnees_invalides(): void
    {
        $response = $this->postJson('/api/inscription', [
            'nom' => '',
            'email' => 'email_invalide',
            'role' => 'admin',
        ]);

        $response->assertStatus(422);
    }

    
    public function test_inscription_avec_email_deja_utilise(): void
    {
        $utilisateur = $this->creerUtilisateur();

        $response = $this->postJson('/api/inscription', [
            'nom' => 'Test',
            'prenom' => 'Sara',
            'surnom' => 'autre_' . bin2hex(random_bytes(4)),
            'email' => $utilisateur->email,
            'mot_de_passe' => 'Password123',
            'mot_de_passe_confirmation' => 'Password123',
            'telephone' => '0612345678',
            'adresse' => 'Rue test',
            'ville' => 'Tetouan',
            'role' => 'client',
        ]);

        $response->assertStatus(422)
                 ->assertJsonValidationErrors(['email']);
    }

    // 4. Inscription avec surnom deja utilise
    public function test_inscription_avec_surnom_deja_utilise(): void
    {
        $utilisateur = $this->creerUtilisateur();

        $response = $this->postJson('/api/inscription', [
            'nom' => 'Test',
            'prenom' => 'Sara',
            'surnom' => $utilisateur->surnom,
            'email' => 'autre_' . bin2hex(random_bytes(4)) . '@example.com',
            'mot_de_passe' => 'Password123',
            'mot_de_passe_confirmation' => 'Password123',
            'telephone' => '0612345678',
            'adresse' => 'Rue test',
            'ville' => 'Tetouan',
            'role' => 'client',
        ]);

        $response->assertStatus(422)
                 ->assertJsonValidationErrors(['surnom']);
    }

    // 5. Connexion avec identifiants corrects
    public function test_connexion_reussie(): void
    {
        $utilisateur = $this->creerUtilisateur();

        $response = $this->postJson('/api/connexion', [
            'email' => $utilisateur->email,
            'mot_de_passe' => 'Password123',
        ]);

        $response->assertStatus(200)
                 ->assertJson([
                     'email' => $utilisateur->email,
                 ])
                 ->assertJsonStructure(['token']);

        $this->assertDatabaseMissing('codes_2fa', [
            'utilisateur_id' => $utilisateur->id,
        ]);
    }

    // 6. Connexion avec mot de passe incorrect
    public function test_connexion_avec_mot_de_passe_incorrect(): void
    {
        $utilisateur = $this->creerUtilisateur();

        $response = $this->postJson('/api/connexion', [
            'email' => $utilisateur->email,
            'mot_de_passe' => 'MauvaisPassword',
        ]);

        $response->assertStatus(401);
    }

    // 7. Connexion avec compte suspendu
    public function test_connexion_avec_compte_suspendu(): void
    {
        $utilisateur = $this->creerUtilisateur();

        DB::table('utilisateurs')
            ->where('id', $utilisateur->id)
            ->update(['statut_compte' => 'suspendu']);

        $response = $this->postJson('/api/connexion', [
            'email' => $utilisateur->email,
            'mot_de_passe' => 'Password123',
        ]);

        $response->assertStatus(403);
    }

    public function test_activation_partenaire_ajoute_un_espace_sans_retirer_client(): void
    {
        $utilisateur = $this->creerUtilisateur();
        $surnomPartenaire = 'Partenaire_' . bin2hex(random_bytes(4));

        $response = $this->actingAs($utilisateur, 'sanctum')
            ->patchJson('/api/profile/partenaire', [
                'surnom' => $surnomPartenaire,
            ]);

        $response->assertOk()
            ->assertJsonPath('user.role', 'partenaire')
            ->assertJsonPath('user.surnom', $surnomPartenaire)
            ->assertJsonPath('user.roles', ['client', 'partenaire']);

        $this->assertDatabaseHas('utilisateurs', [
            'id' => $utilisateur->id,
            'role' => 'partenaire',
            'surnom' => $surnomPartenaire,
        ]);
    }

    public function test_espace_actif_peut_etre_change_vers_un_role_autorise(): void
    {
        $utilisateur = $this->creerUtilisateur([
            'role' => 'partenaire',
            'roles' => ['client', 'partenaire'],
        ]);

        $response = $this->actingAs($utilisateur, 'sanctum')
            ->patchJson('/api/profile/role', ['role' => 'client']);

        $response->assertOk()
            ->assertJsonPath('user.role', 'client')
            ->assertJsonPath('user.roles', ['client', 'partenaire']);
    }

    public function test_partenaire_ne_peut_pas_activer_deux_fois_son_espace(): void
    {
        $utilisateur = $this->creerUtilisateur([
            'role' => 'partenaire',
            'roles' => ['partenaire'],
        ]);

        $this->actingAs($utilisateur, 'sanctum')
            ->patchJson('/api/profile/partenaire', [
                'surnom' => $utilisateur->surnom,
            ])
            ->assertStatus(409);
    }

    public function test_un_partenaire_peut_creer_son_espace_client_avec_un_surnom(): void
    {
        $utilisateur = $this->creerUtilisateur([
            'role' => 'partenaire',
            'roles' => ['partenaire'],
        ]);
        $surnomClient = 'Client_' . bin2hex(random_bytes(4));

        $response = $this->actingAs($utilisateur, 'sanctum')
            ->patchJson('/api/profile/client', ['surnom' => $surnomClient]);

        $response->assertOk()
            ->assertJsonPath('user.role', 'client')
            ->assertJsonPath('user.surnom', $surnomClient)
            ->assertJsonPath('user.roles', ['partenaire', 'client']);

        $this->assertDatabaseHas('utilisateurs', [
            'id' => $utilisateur->id,
            'role' => 'client',
            'surnom' => $surnomClient,
        ]);
    }

    public function test_un_partenaire_peut_activer_son_espace_client_sans_changer_son_surnom(): void
    {
        $surnom = 'Partenaire_' . bin2hex(random_bytes(4));
        $utilisateur = $this->creerUtilisateur([
            'role' => 'partenaire',
            'roles' => ['partenaire'],
            'surnom' => $surnom,
        ]);

        $this->actingAs($utilisateur, 'sanctum')
            ->patchJson('/api/profile/client')
            ->assertOk()
            ->assertJsonPath('user.role', 'client')
            ->assertJsonPath('user.surnom', $surnom)
            ->assertJsonPath('user.roles', ['partenaire', 'client']);
    }

    public function test_espace_non_attribue_ne_peut_pas_etre_active(): void
    {
        $utilisateur = $this->creerUtilisateur();

        $this->actingAs($utilisateur, 'sanctum')
            ->patchJson('/api/profile/role', ['role' => 'partenaire'])
            ->assertForbidden();
    }
}