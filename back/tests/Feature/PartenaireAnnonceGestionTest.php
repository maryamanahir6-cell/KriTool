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
use Tests\TestCase;

class PartenaireAnnonceGestionTest extends TestCase
{
    use DatabaseTransactions;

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
            'caution' => 100,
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
            'caution' => 100,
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
            'caution' => 125,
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
            'caution' => 125,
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
