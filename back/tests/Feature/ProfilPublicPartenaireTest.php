<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfilPublicPartenaireTest extends TestCase
{
    use DatabaseTransactions;

    private function creerUtilisateur(string $role, array $roles = []): Utilisateur
    {
        $unique = (string) Str::uuid();

        return Utilisateur::create([
            'nom' => 'Test',
            'prenom' => $role === 'partenaire' ? 'Partenaire' : 'Client',
            'surnom' => 'profil_' . $unique,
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

    public function test_profil_public_calcule_la_note_de_la_personne_et_affiche_les_commentaires_publies(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $clients = [
            $this->creerUtilisateur('client'),
            $this->creerUtilisateur('client'),
            $this->creerUtilisateur('client'),
        ];
        $reservationId = DB::table('reservations')->value('id');
        $this->assertNotNull($reservationId);

        foreach ([
            [$clients[0], 1, 5, 'Très bon partenaire.', 1],
            [$clients[1], 5, 3, 'Communication rapide.', 1],
            [$clients[2], 5, 1, 'Avis non publié.', 0],
        ] as [$client, $noteObjet, $notePersonne, $commentaire, $visible]) {
            DB::table('evaluations')->insert([
                'reservation_id' => $reservationId,
                'auteur_id' => $client->id,
                'cible_id' => $partenaire->id,
                'type_evaluation' => 'client_vers_partenaire',
                'note_objet' => $noteObjet,
                'note_personne' => $notePersonne,
                'commentaire' => $commentaire,
                'token' => Str::random(32),
                'date_demande' => now(),
                'date_reponse' => now(),
                'visible' => $visible,
            ]);
        }

        $this->getJson('/api/partenaires/' . $partenaire->id . '/profil')
            ->assertOk()
            ->assertJsonPath('profil.id', $partenaire->id)
            ->assertJsonPath('evaluation.note_moyenne', 4)
            ->assertJsonPath('evaluation.nombre_avis', 2)
            ->assertJsonCount(2, 'evaluation.avis')
            ->assertJsonFragment([
                'note' => 5,
                'commentaire' => 'Très bon partenaire.',
            ])
            ->assertJsonFragment([
                'note' => 3,
                'commentaire' => 'Communication rapide.',
            ]);
    }

    public function test_un_client_peut_s_abonner_et_se_desabonner_d_un_partenaire(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        Sanctum::actingAs($client);

        $url = '/api/partenaires/' . $partenaire->id . '/abonnement';

        $this->putJson($url)
            ->assertOk()
            ->assertJsonPath('abonne', true);
        $this->putJson($url)->assertOk();
        $this->assertSame(
            1,
            DB::table('abonnements_notification')
                ->where('client_id', $client->id)
                ->where('partenaire_id', $partenaire->id)
                ->count()
        );

        $this->getJson('/api/partenaires/' . $partenaire->id . '/profil')
            ->assertOk()
            ->assertJsonPath('abonne', true);

        $this->deleteJson($url)
            ->assertOk()
            ->assertJsonPath('abonne', false);
        $this->getJson('/api/partenaires/' . $partenaire->id . '/profil')
            ->assertOk()
            ->assertJsonPath('abonne', false);
    }

    public function test_un_client_peut_s_abonner_a_un_objet_dans_la_meme_table(): void
    {
        $client = $this->creerUtilisateur('client');
        $annonce = DB::table('annonces')->first(['id', 'objet_id']);
        $this->assertNotNull($annonce);
        Sanctum::actingAs($client);

        $url = '/api/annonces/' . $annonce->id . '/abonnement';

        $this->putJson($url)
            ->assertOk()
            ->assertJsonPath('abonne', true);
        $this->getJson($url)
            ->assertOk()
            ->assertJsonPath('abonne', true);
        $this->assertDatabaseHas('abonnements_notification', [
            'client_id' => $client->id,
            'objet_id' => $annonce->objet_id,
            'partenaire_id' => null,
        ]);

        $this->deleteJson($url)
            ->assertOk()
            ->assertJsonPath('abonne', false);
        $this->assertDatabaseMissing('abonnements_notification', [
            'client_id' => $client->id,
            'objet_id' => $annonce->objet_id,
        ]);
    }

    public function test_un_compte_avec_les_deux_espaces_peut_s_abonner_aux_partenaires_et_aux_objets(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('partenaire', ['client', 'partenaire']);
        $annonce = DB::table('annonces')->first(['id', 'objet_id']);
        $this->assertNotNull($annonce);
        Sanctum::actingAs($client);

        $this->putJson('/api/partenaires/' . $partenaire->id . '/abonnement')
            ->assertOk()
            ->assertJsonPath('abonne', true);
        $this->getJson('/api/partenaires/' . $partenaire->id . '/profil')
            ->assertOk()
            ->assertJsonPath('abonne', true);

        $this->putJson('/api/annonces/' . $annonce->id . '/abonnement')
            ->assertOk()
            ->assertJsonPath('abonne', true);
    }

    public function test_seuls_les_clients_peuvent_s_abonner(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        Sanctum::actingAs($this->creerUtilisateur('partenaire'));

        $this->putJson('/api/partenaires/' . $partenaire->id . '/abonnement')
            ->assertForbidden();
    }
}
