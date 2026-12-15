<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\Utilisateur;
use App\Models\code2fa;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Foundation\Testing\DatabaseTransactions;

class TwoFactorTest extends TestCase
{
    use DatabaseTransactions;

    // Creer un utilisateur de test
    private function creerUtilisateur(): Utilisateur
    {
        $identifiant = bin2hex(random_bytes(4));

        return Utilisateur::create([
            'nom' => 'Test',
            'prenom' => 'Utilisateur',
            'surnom' => 'test_' . $identifiant,
            'email' => 'test_' . $identifiant . '@example.com',
            'mot_de_passe' => Hash::make('Password123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tetouan',
            'role' => 'client',
            'double_auth_active' => true,
        ]);
    }

  
    private function creerCode(Utilisateur $user, array $donnees = []): code2fa
    {
        return code2fa::create(array_merge([
            'utilisateur_id' => $user->id,
            'code_hash' => Hash::make('123456'),
            'expire_at' => now()->addMinutes(5),
            'essais' => 0,
            'utilise' => false,
        ], $donnees));
    }

    
    public function test_renvoi_et_expiration_exacte_malgre_le_delai_du_mail(): void
    {
        $user = $this->creerUtilisateur();
        $this->creerCode($user);
        $mails = \Illuminate\Support\Facades\Mail::mailer('array')->getSymfonyTransport();
        $this->freezeTime();
        \Illuminate\Support\Facades\Event::listen(\Illuminate\Mail\Events\MessageSent::class, fn () => $this->travel(8)->seconds());

        $this->postJson('/api/2fa/renvoyer', ['email' => $user->email])
            ->assertOk()->assertJsonPath('expires_in', 112);
        $texte = $mails->messages()->last()->getOriginalMessage()->getTextBody();
        preg_match('/\b(\d{6})\b/', $texte, $code);
        $this->assertNotEmpty($code[1] ?? null);
        $ancien = DB::table('codes_2fa')->where('utilisateur_id', $user->id)->oldest('id')->first();
        $this->assertTrue((bool) $ancien->utilise);
        $this->travel(111)->seconds();
        $this->postJson('/api/2fa/verifier', ['email' => $user->email, 'code' => $code[1]])->assertOk();

        $this->postJson('/api/2fa/renvoyer', ['email' => $user->email])->assertOk();
        $texte = $mails->messages()->last()->getOriginalMessage()->getTextBody();
        preg_match('/\b(\d{6})\b/', $texte, $suivant);
        $this->assertNotEmpty($suivant[1] ?? null);
        $this->postJson('/api/2fa/verifier', ['email' => $user->email, 'code' => $code[1]])
            ->assertUnprocessable()->assertJsonPath('code', 'CODE_INCORRECT');
        $this->travel(112)->seconds();
        $this->postJson('/api/2fa/verifier', ['email' => $user->email, 'code' => $suivant[1]])
            ->assertUnprocessable()->assertJsonPath('code', 'CODE_EXPIRE');
    }

    public function test_verification_avec_code_correct(): void
    {
        $user = $this->creerUtilisateur();
        $this->creerCode($user);

        $response = $this->postJson('/api/2fa/verifier', [
            'email' => $user->email,
            'code' => '123456',
        ]);

        $response->assertStatus(200)
                 ->assertJsonStructure([
                     'message',
                     'token',
                     'utilisateur' => [
                         'id',
                         'nom',
                         'prenom',
                         'surnom',
                         'email',
                     ],
                 ]);

        $this->assertDatabaseHas('codes_2fa', [
            'utilisateur_id' => $user->id,
            'utilise' => 1,
        ]);

        $this->assertDatabaseHas('personal_access_tokens', [
            'tokenable_id' => $user->id,
        ]);
    }

    
    public function test_verification_avec_code_incorrect(): void
    {
        $user = $this->creerUtilisateur();
        $this->creerCode($user);

        $response = $this->postJson('/api/2fa/verifier', [
            'email' => $user->email,
            'code' => '654321',
        ]);

        $response->assertStatus(422);

        $this->assertDatabaseHas('codes_2fa', [
            'utilisateur_id' => $user->id,
            'essais' => 1,
        ]);
    }

    
    public function test_verification_avec_code_expire(): void
    {
        $user = $this->creerUtilisateur();

        $this->creerCode($user, [
            'expire_at' => now()->subMinutes(5),
        ]);

        $response = $this->postJson('/api/2fa/verifier', [
            'email' => $user->email,
            'code' => '123456',
        ]);

        $response->assertStatus(422);
    }

    // 4. Verification avec un code deja utilise
    public function test_verification_avec_code_deja_utilise(): void
    {
        $user = $this->creerUtilisateur();

        $this->creerCode($user, [
            'utilise' => true,
        ]);

        $response = $this->postJson('/api/2fa/verifier', [
            'email' => $user->email,
            'code' => '123456',
        ]);

        $response->assertStatus(422);
    }

    
    public function test_blocage_apres_trois_tentatives(): void
    {
        $user = $this->creerUtilisateur();
        $this->creerCode($user);

        // Deux premieres tentatives incorrectes
        for ($i = 0; $i < 2; $i++) {
            $this->postJson('/api/2fa/verifier', [
                'email' => $user->email,
                'code' => '654321',
            ])->assertStatus(422);
        }

        
        $response = $this->postJson('/api/2fa/verifier', [
            'email' => $user->email,
            'code' => '654321',
        ]);

        $response->assertStatus(429);

        $this->assertDatabaseHas('codes_2fa', [
            'utilisateur_id' => $user->id,
            'essais' => 3,
        ]);
    }

   
    public function test_verification_avec_email_inexistant(): void
    {
        $response = $this->postJson('/api/2fa/verifier', [
            'email' => 'inexistant@example.com',
            'code' => '123456',
        ]);

        $response->assertStatus(422);
    }

    
    public function test_verification_avec_compte_suspendu(): void
    {
        $user = $this->creerUtilisateur();
        $this->creerCode($user);

        DB::table('utilisateurs')
            ->where('id', $user->id)
            ->update(['statut_compte' => 'suspendu']);

        $response = $this->postJson('/api/2fa/verifier', [
            'email' => $user->email,
            'code' => '123456',
        ]);

        $response->assertStatus(403);
    }
}
