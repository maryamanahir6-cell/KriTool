<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class PasswordResetTest extends TestCase
{
    use DatabaseTransactions;

    private $user;
    private $email;

    protected function setUp(): void
    {
        parent::setUp();

        $this->email = 'test.reset@gmail.com';

        // Créer un utilisateur pour les tests
        $this->user = Utilisateur::create([
            'nom' => 'Test',
            'prenom' => 'Utilisateur',
            'surnom' => 'testreset',
            'email' => $this->email,
            'mot_de_passe' => Hash::make('Ancien123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tanger',
            'role' => 'client',
            'double_auth_active' => true,
        ]);

        // Nettoyer les anciennes données de cache de ce test
        Cache::store('file')->forget('reset_code:' . strtolower($this->email));
        Cache::store('file')->forget('reset_token:' . strtolower($this->email));
    }

    protected function tearDown(): void
    {
        Cache::store('file')->forget('reset_code:' . strtolower($this->email));
        Cache::store('file')->forget('reset_token:' . strtolower($this->email));

        parent::tearDown();
    }

    // Récupérer le code envoyé dans le contenu de l'email simulé
    private function envoyerCodeEtRecuperer(): string
    {
        $code = null;

        Mail::shouldReceive('raw')
            ->once()
            ->withArgs(function ($message, $callback) use (&$code) {

                preg_match('/réinitialisation du mot de passe KriTool est : (\d{6})/', $message, $matches);

                if (isset($matches[1])) {
                    $code = $matches[1];
                }

                return true;
            })
            ->andReturn(null);

        $response = $this->postJson('/api/mot-de-passe/envoyer-code', [
            'email' => $this->email,
        ]);

        $response->assertStatus(200);

        $this->assertNotNull($code, 'Le code de réinitialisation doit être présent dans le mail.');

        return $code;
    }

    // 1. Vérifier l'envoi du code
    public function test_envoi_code_reinitialisation()
    {
        $code = $this->envoyerCodeEtRecuperer();

        $this->assertEquals(6, strlen($code));

        $this->assertTrue(
            Cache::store('file')->has('reset_code:' . strtolower($this->email))
        );
    }

    // 2. Vérifier le comportement avec un email inconnu
    public function test_envoi_code_email_inconnu()
    {
        Mail::shouldReceive('raw')->never();

        $response = $this->postJson('/api/mot-de-passe/envoyer-code', [
            'email' => 'inconnu@gmail.com',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'email' => 'inconnu@gmail.com',
            ]);
    }

    // 3. Vérifier un code correct
    public function test_verification_code_correct()
    {
        $code = $this->envoyerCodeEtRecuperer();

        $response = $this->postJson('/api/mot-de-passe/verifier-code', [
            'email' => $this->email,
            'code' => $code,
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Code vérifié',
            ])
            ->assertJsonStructure([
                'message',
                'reset_token',
            ]);

        $this->assertFalse(
            Cache::store('file')->has('reset_code:' . strtolower($this->email))
        );
    }

    // 4. Vérifier un code incorrect
    public function test_verification_code_incorrect()
    {
        $this->envoyerCodeEtRecuperer();

        $response = $this->postJson('/api/mot-de-passe/verifier-code', [
            'email' => $this->email,
            'code' => '000000',
        ]);

        $response->assertStatus(422)
            ->assertJson([
                'message' => 'Code incorrect.',
            ]);
    }

    // 5. Vérifier un code expiré
    public function test_verification_code_expire()
    {
        Cache::store('file')->put(
            'reset_code:' . strtolower($this->email),
            [
                'hash' => Hash::make('123456'),
                'essais' => 0,
            ],
            now()->subMinute()
        );

        $response = $this->postJson('/api/mot-de-passe/verifier-code', [
            'email' => $this->email,
            'code' => '123456',
        ]);

        $response->assertStatus(422);
    }

    // 6. Vérifier le blocage après plusieurs tentatives incorrectes
    public function test_blocage_apres_tentatives_incorrectes()
    {
        // Le contrôleur utilise cette valeur pour le nombre maximal d'essais
        DB::table('parametres')->updateOrInsert(
            ['cle' => 'essais_max_2fa'],
            ['valeur' => '3']
        );

        $this->envoyerCodeEtRecuperer();

        for ($i = 1; $i <= 3; $i++) {

            $response = $this->postJson('/api/mot-de-passe/verifier-code', [
                'email' => $this->email,
                'code' => '000000',
            ]);

            if ($i < 3) {
                $response->assertStatus(422);
            } else {
                $response->assertStatus(429);
            }
        }

        $this->assertFalse(
            Cache::store('file')->has('reset_code:' . strtolower($this->email))
        );
    }

    // 7. Vérifier la réinitialisation du mot de passe
    public function test_reinitialisation_mot_de_passe_reussie()
    {
        $code = $this->envoyerCodeEtRecuperer();

        // Vérifier le code
        $verification = $this->postJson('/api/mot-de-passe/verifier-code', [
            'email' => $this->email,
            'code' => $code,
        ]);

        $verification->assertStatus(200);

        $resetToken = $verification->json('reset_token');

        // Réinitialiser le mot de passe
        $response = $this->postJson('/api/mot-de-passe/reinitialiser', [
            'email' => $this->email,
            'reset_token' => $resetToken,
            'mot_de_passe' => 'Nouveau123',
            'mot_de_passe_confirmation' => 'Nouveau123',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'message' => 'Mot de passe modifié.Vous pouvez vous connecter.',
            ]);

        // Vérifier que le nouveau mot de passe est enregistré
        $this->assertTrue(
            Hash::check('Nouveau123', $this->user->fresh()->mot_de_passe)
        );

        // Vérifier que l'ancien mot de passe ne fonctionne plus
        $this->assertFalse(
            Hash::check('Ancien123', $this->user->fresh()->mot_de_passe)
        );

        // Vérifier que le token a été supprimé
        $this->assertFalse(
            Cache::store('file')->has('reset_token:' . strtolower($this->email))
        );
    }

    // 8. Vérifier le refus d'un token incorrect
    public function test_reinitialisation_avec_token_incorrect()
    {
        $response = $this->postJson('/api/mot-de-passe/reinitialiser', [
            'email' => $this->email,
            'reset_token' => 'faux_token',
            'mot_de_passe' => 'Nouveau123',
            'mot_de_passe_confirmation' => 'Nouveau123',
        ]);

        $response->assertStatus(422);

        $this->assertTrue(
            Hash::check('Ancien123', $this->user->fresh()->mot_de_passe)
        );
    }

    // 9. Vérifier qu'un token ne peut pas être utilisé deux fois
    public function test_reinitialisation_token_utilise_une_seule_fois()
    {
        $code = $this->envoyerCodeEtRecuperer();

        $verification = $this->postJson('/api/mot-de-passe/verifier-code', [
            'email' => $this->email,
            'code' => $code,
        ]);

        $resetToken = $verification->json('reset_token');

        $donnees = [
            'email' => $this->email,
            'reset_token' => $resetToken,
            'mot_de_passe' => 'Nouveau123',
            'mot_de_passe_confirmation' => 'Nouveau123',
        ];

        // Première utilisation
        $this->postJson('/api/mot-de-passe/reinitialiser', $donnees)
            ->assertStatus(200);

        // Deuxième utilisation
        $this->postJson('/api/mot-de-passe/reinitialiser', $donnees)
            ->assertStatus(422);
    }
}
