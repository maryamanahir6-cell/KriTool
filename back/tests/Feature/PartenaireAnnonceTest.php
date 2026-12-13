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

class PartenaireAnnonceTest extends TestCase
{
    use DatabaseTransactions;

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
            'quantite' => 2,
            'caution' => 100,
            'valeur' => 500,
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

    // 1. Un visiteur ne peut pas publier
    public function test_creation_annonce_refuse_un_visiteur(): void
    {
        $response = $this->postJson('/api/partenaire/annonces', []);

        $response->assertStatus(401);
    }

    // 2. Un client ne peut pas publier une annonce
    public function test_creation_annonce_refuse_un_client(): void
    {
        $client = $this->creerUtilisateur('client');

        Sanctum::actingAs($client);

        $response = $this->postJson('/api/partenaire/annonces', []);

        $response->assertStatus(403);
    }

    // 3. Un partenaire suspendu ne peut pas publier
   public function test_creation_annonce_refuse_un_partenaire_suspendu(): void
{
    $partenaire = $this->creerUtilisateur('partenaire');

    DB::table('utilisateurs')
        ->where('id', $partenaire->id)
        ->update(['statut_compte' => 'suspendu']);

    // Actualiser les informations du partenaire depuis la base
    $partenaire->refresh();

    Sanctum::actingAs($partenaire);

    $response = $this->postJson('/api/partenaire/annonces', []);

    $response->assertStatus(403);
}

    // 4. Un partenaire peut publier une annonce
    public function test_creation_annonce_reussie(): void
    {
        Storage::fake('public');

        $partenaire = $this->creerUtilisateur('partenaire');

        Sanctum::actingAs($partenaire);

        $donnees = $this->donneesAnnonce();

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
            'quantite' => 1,
        ]);

        $this->assertDatabaseHas('annonces', [
            'objet_id' => $objetId,
            'ville' => 'Tanger',
            'statut' => 'active',
        ]);

        $this->assertDatabaseHas('photos_objets', [
            'objet_id' => $objetId,
            'ordre' => 0,
        ]);

        $chemin = DB::table('photos_objets')
            ->where('objet_id', $objetId)
            ->value('chemin');

        $response->assertJsonPath('annonce.photos.0', '/storage/' . $chemin);
        Storage::disk('public')->assertExists($chemin);
    }

    // 5. Vérifier les champs obligatoires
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
}
