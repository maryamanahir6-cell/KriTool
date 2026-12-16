<?php
namespace Tests\Feature;
use Tests\TestCase;
use App\Models\Utilisateur;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Foundation\Testing\DatabaseTransactions;

class AuthTest extends TestCase
{
    use DatabaseTransactions;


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


    public function test_connexion_avec_mot_de_passe_incorrect(): void
    {
        $utilisateur = $this->creerUtilisateur();

        $response = $this->postJson('/api/connexion', [
            'email' => $utilisateur->email,
            'mot_de_passe' => 'MauvaisPassword',
        ]);

        $response->assertStatus(401);
    }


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

    private function dernierCodeDeuxFacteurs(): string
    {
        $transport = Mail::mailer('array')->getSymfonyTransport();
        $texte = $transport->messages()->last()->getOriginalMessage()->getTextBody();
        $this->assertSame(1, preg_match('/\b(\d{6})\b/', $texte, $code));

        return $code[1];
    }

    private function verifierSessionDeChangement(string $profil): void
    {
        $this->postJson($profil . '/envoyer-code')->assertOk();
        $this->postJson($profil . '/verifier-code', ['code' => $this->dernierCodeDeuxFacteurs()])->assertOk();
    }

    public function test_activation_partenaire_ajoute_un_espace_sans_retirer_client(): void
    {
        $utilisateur = $this->creerUtilisateur();
        $surnomPartenaire = 'Partenaire_' . bin2hex(random_bytes(4));

        $this->withToken($utilisateur->createToken('test')->plainTextToken);
        $donnees = ['surnom' => $surnomPartenaire];
        $this->patchJson('/api/profile/partenaire', $donnees)->assertForbidden()
            ->assertJsonPath('code', 'VERIFICATION_NECESSAIRE')
            ->assertJsonPath('role_verification', 'client');
        $this->assertSame(['client'], $utilisateur->fresh()->workspaceRoles());
        $this->assertSame($utilisateur->surnom, $utilisateur->fresh()->surnom);

        $this->verifierSessionDeChangement('/api/client/profile');
        $this->patchJson('/api/profile/partenaire', $donnees)->assertOk()
            ->assertJsonPath('user.id', $utilisateur->id)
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

        $this->withToken($utilisateur->createToken('test')->plainTextToken);
        $this->patchJson('/api/profile/role', ['role' => 'client'])->assertForbidden()
            ->assertJsonPath('code', 'VERIFICATION_NECESSAIRE')
            ->assertJsonPath('role_verification', 'partenaire');
        $this->assertSame('partenaire', $utilisateur->fresh()->role);

        $this->verifierSessionDeChangement('/api/partenaire/profil');
        $this->patchJson('/api/profile/role', ['role' => 'client'])->assertOk()
            ->assertJsonPath('user.role', 'client')
            ->assertJsonPath('user.roles', ['client', 'partenaire']);
        $autorisation = $this->postJson('/api/client/profile/autoriser')->assertOk();
        $this->getJson('/api/client/profile', ['X-Profil-Token' => $autorisation->json('profil_token')])->assertOk();
        $this->patchJson('/api/profile/role', ['role' => 'partenaire'])->assertOk()
            ->assertJsonPath('user.role', 'partenaire');

        app('auth')->forgetGuards();
        $this->withToken($utilisateur->createToken('autre session')->plainTextToken);
        $this->patchJson('/api/profile/role', ['role' => 'client'])->assertForbidden()
            ->assertJsonPath('code', 'VERIFICATION_NECESSAIRE');
    }

    public function test_le_code_valide_a_la_connexion_est_reutilise(): void
    {
        $utilisateur = $this->creerUtilisateur(['roles' => ['client', 'partenaire']]);
        $this->postJson('/api/2fa/renvoyer', ['email' => $utilisateur->email])->assertOk();
        $connexion = $this->postJson('/api/2fa/verifier', [
            'email' => $utilisateur->email,
            'code' => $this->dernierCodeDeuxFacteurs(),
        ])->assertOk();

        $this->withToken($connexion->json('token'))
            ->patchJson('/api/profile/role', ['role' => 'partenaire'])->assertOk()
            ->assertJsonPath('user.role', 'partenaire');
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

        $this->withToken($utilisateur->createToken('test')->plainTextToken);
        $donnees = ['surnom' => $surnomClient];
        $this->patchJson('/api/profile/client', $donnees)->assertForbidden()
            ->assertJsonPath('code', 'VERIFICATION_NECESSAIRE')
            ->assertJsonPath('role_verification', 'partenaire');
        $this->assertSame(['partenaire'], $utilisateur->fresh()->workspaceRoles());
        $this->assertSame($utilisateur->surnom, $utilisateur->fresh()->surnom);

        $this->verifierSessionDeChangement('/api/partenaire/profil');
        $this->patchJson('/api/profile/client', $donnees)->assertOk()
            ->assertJsonPath('user.id', $utilisateur->id)
            ->assertJsonPath('user.role', 'client')
            ->assertJsonPath('user.surnom', $surnomClient)
            ->assertJsonPath('user.roles', ['partenaire', 'client']);

        $this->assertDatabaseHas('utilisateurs', [
            'id' => $utilisateur->id,
            'role' => 'client',
            'surnom' => $surnomClient,
        ]);
    }

    public function test_espace_non_attribue_ne_peut_pas_etre_active(): void
    {
        $utilisateur = $this->creerUtilisateur();

        $this->actingAs($utilisateur, 'sanctum')
            ->patchJson('/api/profile/role', ['role' => 'partenaire'])
            ->assertForbidden();
    }
}