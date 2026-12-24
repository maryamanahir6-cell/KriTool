<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Cloudinary\Cloudinary as CloudinaryClient;
use Cloudinary\Api\Upload\UploadApi;

class PartenaireAnnonceTest extends TestCase
{
    use DatabaseTransactions;

    private function simulerCloudinary(): void
    {
        $uploadApi = \Mockery::mock(UploadApi::class);
        $compteur = 0;
        $uploadApi->shouldReceive('upload')
            ->andReturnUsing(function ($chemin, $options) use (&$compteur) {
                $this->assertSame('kritool/objets', $options['folder']);
                $compteur++;

                return new \Cloudinary\Api\ApiResponse([
                    'secure_url' => "https://res.cloudinary.com/test/image/upload/photo{$compteur}.jpg",
                    'public_id' => "kritool/objets/photo{$compteur}",
                ], ['x-featureratelimit-reset' => ['0']]);
            });

        $cloudinary = \Mockery::mock(CloudinaryClient::class);
        $cloudinary->shouldReceive('uploadApi')->andReturn($uploadApi);
        $this->app->instance(CloudinaryClient::class, $cloudinary);
    }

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

    private function donneesAnnonce(): array
    {
        $categorieId = DB::table('categories')->value('id');

        return [
            'nom' => 'Objet test annonce',
            'categorie_id' => $categorieId,
            'description' => 'Description de test',
            'marque' => 'Bosch',
            'modele' => 'Modele test',
            'etat' => 'bon',
            'caution' => 25,
            'prix_par_jour' => 50,
            'ville' => 'Tanger',
            'latitude' => 35.7595,
            'longitude' => -5.834,
            'date_dispo_debut' => now()->addDay()->toDateString(),
            'date_dispo_fin' => now()->addDays(30)->toDateString(),
            'livraison_possible' => 0,
            'photos' => [
                UploadedFile::fake()->create(
                    'photo.jpg',
                    100,
                    'image/jpeg'
                ),
            ],
        ];
    }


    public function test_creation_annonce_refuse_un_visiteur(): void
    {
        $response = $this->postJson('/api/partenaire/annonces', []);

        $response->assertStatus(401);
    }


    public function test_creation_annonce_refuse_un_client(): void
    {
        $client = $this->creerUtilisateur('client');

        Sanctum::actingAs($client);

        $response = $this->postJson('/api/partenaire/annonces', []);

        $response->assertStatus(403);
    }


   public function test_creation_annonce_refuse_un_partenaire_suspendu(): void
{
    $partenaire = $this->creerUtilisateur('partenaire');

    DB::table('utilisateurs')
        ->where('id', $partenaire->id)
        ->update(['statut_compte' => 'suspendu']);


    $partenaire->refresh();

    Sanctum::actingAs($partenaire);

    $response = $this->postJson('/api/partenaire/annonces', []);

    $response->assertStatus(403);
}


    public function test_creation_annonce_reussie(): void
    {
        Storage::fake('public');
        $this->simulerCloudinary();

        $partenaire = $this->creerUtilisateur('partenaire');
        $abonne = $this->creerUtilisateur('client');
        DB::table('abonnements_notification')->insert([
            'client_id' => $abonne->id,
            'categorie_id' => null,
            'ville' => null,
            'objet_id' => null,
            'partenaire_id' => $partenaire->id,
        ]);

        Sanctum::actingAs($partenaire);

        $donnees = $this->donneesAnnonce();
        $donnees['photos'][] = UploadedFile::fake()->create(
            'photo-secondaire.jpg',
            100,
            'image/jpeg'
        );

        $response = $this->postJson(
            '/api/partenaire/annonces',
            $donnees
        );

        $response->assertStatus(201)
            ->assertJsonPath('message', 'Annonce publiée.')
            ->assertJsonPath('annonce.nom', 'Objet test annonce')
            ->assertJsonPath('annonce.statut', 'active');

        $objetId = $response->json('annonce.objet_id');

        $this->assertDatabaseHas('objets', [
            'id' => $objetId,
            'partenaire_id' => $partenaire->id,
            'nom' => 'Objet test annonce',
        ]);

        $this->assertDatabaseHas('annonces', [
            'objet_id' => $objetId,
            'ville' => 'Tanger',
            'statut' => 'active',
        ]);
        $this->assertDatabaseHas('notifications', [
            'utilisateur_id' => $abonne->id,
            'type' => 'annonce',
            'annonce_id' => $response->json('annonce.annonce_id'),
        ]);

        $this->assertDatabaseHas('photos_objets', [
            'objet_id' => $objetId,
            'ordre' => 0,
        ]);

        $chemin = DB::table('photos_objets')
            ->where('objet_id', $objetId)
            ->value('chemin');

        $this->assertSame('https://res.cloudinary.com/test/image/upload/photo1.jpg', $chemin);
        $response->assertJsonPath('annonce.photos.0', $chemin);
        $response->assertJsonPath(
            'annonce.photos.1',
            'https://res.cloudinary.com/test/image/upload/photo2.jpg'
        );
        $this->assertDatabaseHas('photos_objets', [
            'objet_id' => $objetId,
            'cloudinary_public_id' => 'kritool/objets/photo1',
            'ordre' => 0,
        ]);
        $this->assertDatabaseHas('photos_objets', [
            'objet_id' => $objetId,
            'cloudinary_public_id' => 'kritool/objets/photo2',
            'ordre' => 1,
        ]);
        $this->assertDatabaseHas('objets', [
            'id' => $objetId,
            'photo' => $chemin,
        ]);

        $abonneObjet = $this->creerUtilisateur('client');
        DB::table('abonnements_notification')->insert([
            'client_id' => $abonneObjet->id,
            'categorie_id' => null,
            'ville' => null,
            'objet_id' => $objetId,
            'partenaire_id' => null,
        ]);

        $annonceId = $response->json('annonce.annonce_id');
        $this->patchJson('/api/partenaire/annonces/' . $annonceId, [
            'prix_par_jour' => 65,
            'date_dispo_fin' => now()->addDays(35)->toDateString(),
        ])->assertOk();

        $this->assertDatabaseHas('notifications', [
            'utilisateur_id' => $abonneObjet->id,
            'type' => 'annonce',
            'annonce_id' => $annonceId,
        ]);
    }


    public function test_creation_annonce_avec_donnees_invalides(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');

        Sanctum::actingAs($partenaire);

        $response = $this->postJson('/api/partenaire/annonces', []);

        $response->assertStatus(422)
            ->assertJsonValidationErrors([
                'nom',
                'categorie_id',
                'etat',
                'caution',
                'prix_par_jour',
                'ville',
                'date_dispo_debut',
                'date_dispo_fin',
                'photos',
            ]);
    }

    public function test_creation_refuse_une_caution_superieure_a_la_moitie_du_prix_journalier(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        Sanctum::actingAs($partenaire);
        $donnees = $this->donneesAnnonce();
        $donnees['caution'] = 25.01;

        $this->postJson('/api/partenaire/annonces', $donnees)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('caution');
    }
}
