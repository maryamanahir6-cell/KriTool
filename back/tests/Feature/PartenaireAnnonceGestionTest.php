<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Cloudinary\Cloudinary as CloudinaryClient;
use Cloudinary\Api\Upload\UploadApi;
use Tests\TestCase;

class PartenaireAnnonceGestionTest extends TestCase
{
    use DatabaseTransactions;

    private function simulerUploadCloudinary(string $url, string $publicId): void
    {
        $uploadApi = \Mockery::mock(UploadApi::class);
        $uploadApi->shouldReceive('upload')
            ->once()
            ->withArgs(function ($chemin, $options) {
                return $options['folder'] === 'kritool/objets'
                    && $options['resource_type'] === 'image';
            })
            ->andReturn(new \Cloudinary\Api\ApiResponse([
                'secure_url' => $url,
                'public_id' => $publicId,
            ], ['x-featureratelimit-reset' => ['0']]));

        $cloudinary = \Mockery::mock(CloudinaryClient::class);
        $cloudinary->shouldReceive('uploadApi')->andReturn($uploadApi);
        $this->app->instance(CloudinaryClient::class, $cloudinary);
    }

    private function creerUtilisateur(string $role = 'partenaire'): Utilisateur
    {
        $unique = (string) Str::uuid();

        return Utilisateur::create([
            'nom' => 'Test',
            'prenom' => 'Partenaire',
            'surnom' => 'partenaire_' . $unique,
            'email' => $unique . '@example.com',
            'mot_de_passe' => Hash::make('Password123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tanger',
            'role' => $role,
            'double_auth_active' => false,
        ]);
    }

    private function creerAnnonce(
        Utilisateur $partenaire,
        string $statut = 'active'
    ): int {
        $categorieId = DB::table('categories')->value('id');

        $this->assertNotNull(
            $categorieId,
            'La base de test doit contenir au moins une catégorie.'
        );

        $objetId = DB::table('objets')->insertGetId([
            'partenaire_id' => $partenaire->id,
            'categorie_id' => $categorieId,
            'nom' => 'Annonce gestion ' . Str::random(6),
            'description' => 'Objet créé pour les tests de gestion.',
            'etat' => 'bon',
            'caution' => 20,
            'archive' => 0,
            'created_at' => now(),
        ]);

        return DB::table('annonces')->insertGetId([
            'objet_id' => $objetId,
            'prix_par_jour' => 50,
            'ville' => 'Tanger',
            'date_dispo_debut' => now()->toDateString(),
            'date_dispo_fin' => now()->addDays(30)->toDateString(),
            'livraison_possible' => 0,
            'frais_livraison' => 0,
            'statut' => $statut,
            'created_at' => now(),
        ]);
    }

    public function test_publication_avec_livraison_notifie_les_abonnes_et_refuse_une_date_passee(): void
    {
        Storage::fake('public');
        $this->simulerUploadCloudinary(
            'https://res.cloudinary.com/test/image/upload/nouvelle.jpg',
            'kritool/objets/nouvelle'
        );
        $partenaire = $this->creerUtilisateur();
        $client = $this->creerUtilisateur('client');
        $autreClient = $this->creerUtilisateur('client');
        DB::table('abonnements_notification')->insert([
            'client_id' => $client->id,
            'partenaire_id' => $partenaire->id,
        ]);
        Sanctum::actingAs($partenaire);
        $aujourdhui = now('Africa/Casablanca');
        $annonce = [
            'nom' => 'Perceuse',
            'categorie_id' => DB::table('categories')->value('id'),
            'etat' => 'bon',
            'caution' => 20,
            'prix_par_jour' => 50,
            'ville' => 'Tanger',
            'date_dispo_debut' => $aujourdhui->copy()->subDay()->toDateString(),
            'date_dispo_fin' => $aujourdhui->copy()->addDays(8)->toDateString(),
            'frais_livraison' => 22,
            'photos' => [UploadedFile::fake()->create('perceuse.png', 1, 'image/png')],
        ];

        $this->post('/api/partenaire/annonces', $annonce, ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('date_dispo_debut');

        $annonce['date_dispo_debut'] = $aujourdhui->toDateString();
        $id = $this->post('/api/partenaire/annonces', $annonce, ['Accept' => 'application/json'])
            ->assertCreated()->json('annonce.annonce_id');
        $this->assertDatabaseHas('annonces', [
            'id' => $id,
            'livraison_possible' => 1,
            'frais_livraison' => 22,
        ]);
        $this->assertDatabaseHas('notifications', ['utilisateur_id' => $client->id, 'annonce_id' => $id]);
        $this->assertDatabaseMissing('notifications', ['utilisateur_id' => $autreClient->id, 'annonce_id' => $id]);

        $this->patchJson('/api/partenaire/annonces/'.$id, [
            'date_dispo_debut' => $aujourdhui->copy()->subDay()->toDateString(),
        ])->assertUnprocessable()->assertJsonValidationErrors('date_dispo_debut');
        Sanctum::actingAs($client);
        $this->getJson('/api/notifications')->assertOk()->assertJsonFragment(['annonce_id' => $id]);
    }

    public function test_partenaire_liste_uniquement_ses_annonces(): void
    {
        $partenaire = $this->creerUtilisateur();
        $autrePartenaire = $this->creerUtilisateur();

        $annonceId = $this->creerAnnonce($partenaire);
        $this->creerAnnonce($autrePartenaire);

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/annonces')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.annonce_id', $annonceId);
    }

    public function test_partenaire_filtre_ses_annonces_par_statut(): void
    {
        $partenaire = $this->creerUtilisateur();

        $annonceArchivee = $this->creerAnnonce($partenaire, 'archivee');
        $this->creerAnnonce($partenaire, 'active');

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/annonces?statut=archivee')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.annonce_id', $annonceArchivee)
            ->assertJsonPath('data.0.statut', 'archivee');
    }

    public function test_partenaire_affiche_le_detail_de_son_annonce(): void
    {
        $partenaire = $this->creerUtilisateur();
        $annonceId = $this->creerAnnonce($partenaire);
        $objetId = DB::table('annonces')
            ->where('id', $annonceId)
            ->value('objet_id');
        DB::table('objets')->where('id', $objetId)->update([
            'photo' => 'objets/10/photo.jpg',
        ]);
        DB::table('photos_objets')->insert([
            'objet_id' => $objetId,
            'chemin' => 'objets/10/photo.jpg',
            'ordre' => 0,
            'created_at' => now(),
        ]);

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/annonces/' . $annonceId)
            ->assertOk()
            ->assertJsonPath('data.annonce_id', $annonceId)
            ->assertJsonPath('data.photo_url', '/storage/objets/10/photo.jpg')
            ->assertJsonPath('data.photos.0.url', '/storage/objets/10/photo.jpg')
            ->assertJsonStructure([
                'data' => ['nom', 'photos']
            ]);
    }

    public function test_suppression_photo_cloudinary_et_conservation_photo_locale(): void
    {
        Storage::fake('public');
        $partenaire = $this->creerUtilisateur();
        $annonceId = $this->creerAnnonce($partenaire);
        $objetId = DB::table('annonces')->where('id', $annonceId)->value('objet_id');
        $cheminLocal = "objets/{$objetId}/ancienne.jpg";
        Storage::disk('public')->put($cheminLocal, 'photo locale');

        $photoLocaleId = DB::table('photos_objets')->insertGetId([
            'objet_id' => $objetId,
            'chemin' => $cheminLocal,
            'ordre' => 0,
            'created_at' => now(),
        ]);
        $photoCloudinaryId = DB::table('photos_objets')->insertGetId([
            'objet_id' => $objetId,
            'chemin' => 'https://res.cloudinary.com/test/image/upload/ancienne',
            'cloudinary_public_id' => 'kritool/objets/ancienne',
            'ordre' => 1,
            'created_at' => now(),
        ]);
        DB::table('objets')->where('id', $objetId)->update(['photo' => $cheminLocal]);

        $uploadApi = \Mockery::mock(UploadApi::class);
        $uploadApi->shouldReceive('upload')
            ->once()
            ->andReturn(new \Cloudinary\Api\ApiResponse([
                'secure_url' => 'https://res.cloudinary.com/test/image/upload/nouvelle',
                'public_id' => 'kritool/objets/nouvelle',
            ], ['x-featureratelimit-reset' => ['0']]));
        $uploadApi->shouldReceive('destroy')
            ->once()
            ->with('kritool/objets/ancienne', ['resource_type' => 'image'])
            ->andReturn(new \Cloudinary\Api\ApiResponse(
                ['result' => 'ok'],
                ['x-featureratelimit-reset' => ['0']]
            ));
        $cloudinary = \Mockery::mock(CloudinaryClient::class);
        $cloudinary->shouldReceive('uploadApi')->andReturn($uploadApi);
        $this->app->instance(CloudinaryClient::class, $cloudinary);

        Sanctum::actingAs($partenaire);
        $this->post('/api/partenaire/annonces/' . $annonceId, [
            '_method' => 'PATCH',
            'photos_a_supprimer' => [$photoCloudinaryId],
            'photos' => [UploadedFile::fake()->create('nouvelle.jpg', 10, 'image/jpeg')],
        ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.photos.0.url', '/storage/' . $cheminLocal)
            ->assertJsonPath('data.photos.1.url', 'https://res.cloudinary.com/test/image/upload/nouvelle');

        $this->assertDatabaseHas('photos_objets', [
            'id' => $photoLocaleId,
            'chemin' => $cheminLocal,
        ]);
        $this->assertDatabaseMissing('photos_objets', ['id' => $photoCloudinaryId]);
        $this->assertDatabaseHas('photos_objets', [
            'objet_id' => $objetId,
            'cloudinary_public_id' => 'kritool/objets/nouvelle',
        ]);
        Storage::disk('public')->assertExists($cheminLocal);

        $this->patchJson('/api/partenaire/annonces/' . $annonceId, [
            'photos_a_supprimer' => [$photoLocaleId],
        ])
            ->assertOk()
            ->assertJsonPath('data.photos.0.url', 'https://res.cloudinary.com/test/image/upload/nouvelle');

        $this->assertDatabaseMissing('photos_objets', ['id' => $photoLocaleId]);
        Storage::disk('public')->assertMissing($cheminLocal);
    }

    public function test_echec_transaction_supprime_uniquement_la_nouvelle_photo_cloudinary(): void
    {
        $partenaire = $this->creerUtilisateur();
        $annonceId = $this->creerAnnonce($partenaire);
        $objetId = DB::table('annonces')->where('id', $annonceId)->value('objet_id');
        $cheminsExistants = [];

        for ($ordre = 0; $ordre < 8; $ordre++) {
            $chemin = "objets/{$objetId}/ancienne-{$ordre}.jpg";
            $cheminsExistants[] = $chemin;
            DB::table('photos_objets')->insert([
                'objet_id' => $objetId,
                'chemin' => $chemin,
                'ordre' => $ordre,
                'created_at' => now(),
            ]);
        }

        $uploadApi = \Mockery::mock(UploadApi::class);
        $uploadApi->shouldReceive('upload')
            ->once()
            ->andReturn(new \Cloudinary\Api\ApiResponse([
                'secure_url' => 'https://res.cloudinary.com/test/image/upload/a-supprimer',
                'public_id' => 'kritool/objets/a-supprimer',
            ], ['x-featureratelimit-reset' => ['0']]));
        $uploadApi->shouldReceive('destroy')
            ->once()
            ->with('kritool/objets/a-supprimer', ['resource_type' => 'image'])
            ->andReturn(new \Cloudinary\Api\ApiResponse(
                ['result' => 'ok'],
                ['x-featureratelimit-reset' => ['0']]
            ));
        $cloudinary = \Mockery::mock(CloudinaryClient::class);
        $cloudinary->shouldReceive('uploadApi')->andReturn($uploadApi);
        $this->app->instance(CloudinaryClient::class, $cloudinary);

        Sanctum::actingAs($partenaire);
        $this->post('/api/partenaire/annonces/' . $annonceId, [
            '_method' => 'PATCH',
            'photos' => [UploadedFile::fake()->create('supprimer.jpg', 10, 'image/jpeg')],
        ], ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('photos');

        $this->assertSame(
            $cheminsExistants,
            DB::table('photos_objets')
                ->where('objet_id', $objetId)
                ->orderBy('ordre')
                ->pluck('chemin')
                ->all()
        );
    }

    public function test_partenaire_ne_peut_pas_voir_annonce_d_un_autre_partenaire(): void
    {
        $partenaire = $this->creerUtilisateur();
        $autrePartenaire = $this->creerUtilisateur();

        $annonceId = $this->creerAnnonce($autrePartenaire);

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/annonces/' . $annonceId)
            ->assertForbidden();
    }

    public function test_partenaire_modifie_son_annonce(): void
    {
        $partenaire = $this->creerUtilisateur();
        $annonceId = $this->creerAnnonce($partenaire);

        Sanctum::actingAs($partenaire);

        $this->patchJson('/api/partenaire/annonces/' . $annonceId, [
            'nom' => 'Perceuse modifiée',
            'prix_par_jour' => 75,
            'ville' => 'Tétouan',
        ])
            ->assertOk()
            ->assertJsonPath('message', 'Annonce modifiée.')
            ->assertJsonPath('data.nom', 'Perceuse modifiée')
            ->assertJsonPath('data.prix_par_jour', 75);

        $objetId = DB::table('annonces')
            ->where('id', $annonceId)
            ->value('objet_id');

        $this->assertDatabaseHas('objets', [
            'id' => $objetId,
            'nom' => 'Perceuse modifiée',
        ]);

        $this->assertDatabaseHas('annonces', [
            'id' => $annonceId,
            'ville' => 'Tétouan',
            'prix_par_jour' => 75,
        ]);
    }

    public function test_modification_refuse_une_caution_superieure_a_la_moitie_du_prix_journalier(): void
    {
        $partenaire = $this->creerUtilisateur();
        $annonceId = $this->creerAnnonce($partenaire);
        Sanctum::actingAs($partenaire);

        $this->patchJson('/api/partenaire/annonces/' . $annonceId, [
            'caution' => 26,
        ])->assertUnprocessable()->assertJsonValidationErrors('caution');

        $this->patchJson('/api/partenaire/annonces/' . $annonceId, [
            'prix_par_jour' => 30,
        ])->assertUnprocessable()->assertJsonValidationErrors('caution');

        $this->patchJson('/api/partenaire/annonces/' . $annonceId, [
            'caution' => 15,
            'prix_par_jour' => 30,
        ])->assertOk();
    }

    public function test_abonne_objet_est_notifie_pour_la_disponibilite_et_les_tarifs(): void
    {
        $partenaire = $this->creerUtilisateur();
        $client = $this->creerUtilisateur('client');
        $annonceId = $this->creerAnnonce($partenaire);
        $objetId = DB::table('annonces')
            ->where('id', $annonceId)
            ->value('objet_id');

        DB::table('abonnements_notification')->insert([
            'client_id' => $client->id,
            'objet_id' => $objetId,
        ]);
        DB::table('abonnements_notification')->insert([
            'client_id' => $client->id,
            'partenaire_id' => $partenaire->id,
        ]);
        Sanctum::actingAs($partenaire);

        $this->patchJson('/api/partenaire/annonces/' . $annonceId, [
            'nom' => 'Nouveau nom',
            'date_dispo_fin' => now()->addDays(40)->toDateString(),
            'livraison_possible' => true,
        ])->assertOk();

        $this->assertSame(
            1,
            DB::table('notifications')
                ->where('utilisateur_id', $client->id)
                ->where('annonce_id', $annonceId)
                ->count()
        );

        $this->patchJson('/api/partenaire/annonces/' . $annonceId, [
            'prix_par_jour' => 75,
            'caution' => 30,
            'frais_livraison' => 15,
            'livraison_possible' => true,
        ])->assertOk();

        $this->assertDatabaseHas('notifications', [
            'utilisateur_id' => $client->id,
            'type' => 'annonce',
            'annonce_id' => $annonceId,
            'message' => 'L’annonce "Nouveau nom" a été mise à jour : prix journalier, caution, frais de livraison.',
        ]);

        $this->patchJson('/api/partenaire/annonces/' . $annonceId, [
            'prix_par_jour' => 75,
            'caution' => 30,
            'frais_livraison' => 15,
            'livraison_possible' => true,
        ])->assertOk();

        $this->assertSame(
            2,
            DB::table('notifications')
                ->where('utilisateur_id', $client->id)
                ->where('annonce_id', $annonceId)
                ->count()
        );
    }

    public function test_partenaire_ne_peut_pas_modifier_annonce_d_un_autre_partenaire(): void
    {
        $partenaire = $this->creerUtilisateur();
        $autrePartenaire = $this->creerUtilisateur();

        $annonceId = $this->creerAnnonce($autrePartenaire);

        Sanctum::actingAs($partenaire);

        $this->patchJson('/api/partenaire/annonces/' . $annonceId, [
            'nom' => 'Modification interdite',
        ])->assertForbidden();
    }

    public function test_partenaire_archive_et_reactive_une_annonce(): void
    {
        $partenaire = $this->creerUtilisateur();
        $client = $this->creerUtilisateur('client');
        $annonceId = $this->creerAnnonce($partenaire);
        $objetId = DB::table('annonces')
            ->where('id', $annonceId)
            ->value('objet_id');
        DB::table('abonnements_notification')->insert([
            'client_id' => $client->id,
            'objet_id' => $objetId,
        ]);

        Sanctum::actingAs($partenaire);

        $this->patchJson('/api/partenaire/annonces/' . $annonceId . '/statut', [
            'statut' => 'archivee',
        ])
            ->assertOk()
            ->assertJsonPath('message', 'Annonce archivée.')
            ->assertJsonPath('data.statut', 'archivee');

        $this->assertDatabaseHas('annonces', [
            'id' => $annonceId,
            'statut' => 'archivee',
        ]);
        $this->assertDatabaseHas('notifications', [
            'utilisateur_id' => $client->id,
            'annonce_id' => $annonceId,
        ]);

        $this->patchJson('/api/partenaire/annonces/' . $annonceId . '/statut', [
            'statut' => 'active',
        ])
            ->assertOk()
            ->assertJsonPath('message', 'Annonce réactivée.')
            ->assertJsonPath('data.statut', 'active');
        $this->assertDatabaseHas('notifications', [
            'utilisateur_id' => $client->id,
            'annonce_id' => $annonceId,
        ]);
    }

    public function test_changement_statut_refuse_une_valeur_invalide(): void
    {
        $partenaire = $this->creerUtilisateur();
        $annonceId = $this->creerAnnonce($partenaire);

        Sanctum::actingAs($partenaire);

        $this->patchJson('/api/partenaire/annonces/' . $annonceId . '/statut', [
            'statut' => 'supprimee',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('statut');
    }

    public function test_un_client_ne_peut_pas_gerer_les_annonces_partenaire(): void
    {
        $client = $this->creerUtilisateur('client');

        Sanctum::actingAs($client);

        $this->getJson('/api/partenaire/annonces')
            ->assertForbidden();
    }
}
