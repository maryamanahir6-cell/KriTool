<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

class RechercheAnnonceTest extends TestCase
{
    use DatabaseTransactions;

    private $partenaire;

    protected function setUp(): void
    {
        parent::setUp();

        $id = Str::uuid();

        $this->partenaire = Utilisateur::create([
            'nom' => 'Test',
            'prenom' => 'Partenaire',
            'surnom' => 'partenaire_' . $id,
            'email' => $id . '@example.com',
            'mot_de_passe' => Hash::make('Password123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tanger',
            'role' => 'partenaire',
            'double_auth_active' => false,
        ]);
    }


private function creerAnnonce(
    string $nom,
    string $ville,
    int $categorieId,
    string $statut = 'active',
    int $archive = 0,
    ?string $dateFin = null,
    ?string $dateDebut = null,
    ?int $partenaireId = null
): int {
    $objetId = DB::table('objets')->insertGetId([
        'partenaire_id' => $partenaireId ?? $this->partenaire->id,
        'categorie_id' => $categorieId,
        'nom' => $nom,
        'description' => 'Description de recherche',
        'etat' => 'bon',
        'caution' => 100,
        'archive' => $archive,
        'created_at' => now(),
    ]);



    $dateDebut = $dateDebut ?? (
        $dateFin
            ? now()->subDays(2)->toDateString()
            : now()->toDateString()
    );

    return DB::table('annonces')->insertGetId([
        'objet_id' => $objetId,
        'prix_par_jour' => 50,
        'ville' => $ville,
        'date_dispo_debut' => $dateDebut,
        'date_dispo_fin' => $dateFin
            ?? now()->addDays(30)->toDateString(),
        'livraison_possible' => 0,
        'frais_livraison' => 0,
        'statut' => $statut,
        'created_at' => now(),
    ]);
}

private function creerClient(): Utilisateur
{
    $id = (string) Str::uuid();

    return Utilisateur::create([
        'nom' => 'Client',
        'prenom' => 'Test',
        'surnom' => 'client_' . $id,
        'email' => $id . '@example.com',
        'mot_de_passe' => Hash::make('Password123'),
        'telephone' => '0600000001',
        'adresse' => 'Adresse test',
        'ville' => 'Tanger',
        'role' => 'client',
        'double_auth_active' => false,
    ]);
}

private function creerReservation(
    int $annonceId,
    int $clientId,
    string $statut,
    string $dateDebut,
    string $dateFin
): int {
    return DB::table('reservations')->insertGetId([
        'annonce_id' => $annonceId,
        'client_id' => $clientId,
        'date_debut' => $dateDebut,
        'date_fin' => $dateFin,
        'prix_total' => 50,
        'livraison_aller' => 0,
        'livraison_retour' => 0,
        'frais_livraison' => 0,
        'statut' => $statut,
        'caution_montant' => 100,
        'created_at' => now(),
    ]);
}



    public function test_les_photos_publiques_supportent_les_anciens_et_nouveaux_chemins(): void
    {
        $disque = \Illuminate\Support\Facades\Storage::fake('public');
        $photo = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aPY8AAAAASUVORK5CYII=');
        $disque->put('objets/ancienne.png', $photo);
        $disque->put('objets/42/recente.png', $photo);

        $this->get('/storage/objets/ancienne.png')->assertOk()->assertHeader('content-type', 'image/png');
        $this->get('/storage/objets/42/recente.png')->assertOk()->assertHeader('content-type', 'image/png');
        $this->get('/storage/objets/42/manquante.png')->assertNotFound();
        $this->assertContains($this->get('/storage/objets/42/script.php')->status(), [403, 404]);
    }

    public function test_recherche_par_nom(): void
    {
        $categorieId = DB::table('categories')->value('id');

        $this->assertNotNull($categorieId);

        $nom = 'ObjetRechercheUnique';

        $this->creerAnnonce(
            $nom,
            'Tanger',
            $categorieId
        );

        $response = $this->getJson('/api/recherche?q=' . $nom);

        $response->assertStatus(200);

        $noms = array_column($response->json('data'), 'nom');

        $this->assertContains($nom, $noms);
    }

    public function test_recherche_formate_les_photos_locales_et_cloudinary(): void
    {
        $categorieId = DB::table('categories')->value('id');
        $annonceId = $this->creerAnnonce(
            'AnnoncePhotosCompatibles',
            'Tanger',
            $categorieId
        );
        $objetId = DB::table('annonces')
            ->where('id', $annonceId)
            ->value('objet_id');
        $urlCloudinary = 'https://res.cloudinary.com/test/image/upload/kritool/objets/photo';

        DB::table('objets')->where('id', $objetId)->update([
            'photo' => $urlCloudinary,
        ]);
        DB::table('photos_objets')->insert([
            [
                'objet_id' => $objetId,
                'chemin' => 'objets/ancienne.jpg',
                'cloudinary_public_id' => null,
                'ordre' => 0,
                'created_at' => now(),
            ],
            [
                'objet_id' => $objetId,
                'chemin' => $urlCloudinary,
                'cloudinary_public_id' => 'kritool/objets/photo',
                'ordre' => 1,
                'created_at' => now(),
            ],
        ]);

        $this->getJson('/api/recherche?q=AnnoncePhotosCompatibles')
            ->assertOk()
            ->assertJsonPath('data.0.photo', $urlCloudinary)
            ->assertJsonPath('data.0.photos.0', '/storage/objets/ancienne.jpg')
            ->assertJsonPath('data.0.photos.1', $urlCloudinary);

        $this->getJson('/api/recherche/' . $annonceId)
            ->assertOk()
            ->assertJsonPath('photo', $urlCloudinary)
            ->assertJsonPath('photos.0', '/storage/objets/ancienne.jpg')
            ->assertJsonPath('photos.1', $urlCloudinary);
    }


    public function test_filtre_premium_exclut_les_annonces_standard_expirees_et_futures(): void
    {
        $categorieId = DB::table('categories')->value('id');
        $active = $this->creerAnnonce('TestAccueilPremiumActif', 'Tanger', $categorieId);
        $standard = $this->creerAnnonce('TestAccueilPremiumStandard', 'Tanger', $categorieId);
        $expiree = $this->creerAnnonce('TestAccueilPremiumExpire', 'Tanger', $categorieId);
        $future = $this->creerAnnonce('TestAccueilPremiumFutur', 'Tanger', $categorieId);
        $masquee = $this->creerAnnonce('TestAccueilPremiumMasque', 'Tanger', $categorieId, 'inactive');

        DB::table('annonces')->whereIn('id', [$active, $masquee])->update([
            'premium_debut' => now()->subDay()->toDateString(),
            'premium_fin' => now()->addDays(3)->toDateString(),
        ]);
        DB::table('annonces')->where('id', $expiree)->update([
            'premium_debut' => now()->subDays(4)->toDateString(),
            'premium_fin' => now()->subDays(2)->toDateString(),
        ]);
        DB::table('annonces')->where('id', $future)->update([
            'premium_debut' => now()->addDays(2)->toDateString(),
            'premium_fin' => now()->addDays(6)->toDateString(),
        ]);

        $this->getJson('/api/recherche?q=TestAccueilPremium&premium=1&par_page=1')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.annonce_id', $active);

        $catalogue = $this->getJson('/api/recherche?q=TestAccueilPremium')->assertOk();
        $this->assertEqualsCanonicalizing([$active, $standard, $expiree, $future], array_column($catalogue->json('data'), 'annonce_id'));
    }


    public function test_recherche_par_ville(): void
    {
        $categorieId = DB::table('categories')->value('id');

        $this->assertNotNull($categorieId);

        $this->creerAnnonce(
            'ObjetVilleUnique',
            'VilleRechercheUnique',
            $categorieId
        );

        $response = $this->getJson(
            '/api/recherche?ville=VilleRechercheUnique'
        );

        $response->assertStatus(200)
            ->assertJsonPath('data.0.ville', 'VilleRechercheUnique');
    }


    public function test_recherche_par_categorie(): void
    {
        $categorieId = DB::table('categories')->value('id');

        $this->assertNotNull($categorieId);

        $nom = 'ObjetCategorieUnique';

        $this->creerAnnonce(
            $nom,
            'Tanger',
            $categorieId
        );

        $response = $this->getJson(
            '/api/recherche?categorie_id=' . $categorieId
        );

        $response->assertStatus(200);

        $noms = array_column($response->json('data'), 'nom');

        $this->assertContains($nom, $noms);
    }


    public function test_recherche_exclut_annonces_non_disponibles(): void
    {
        $categorieId = DB::table('categories')->value('id');

        $this->assertNotNull($categorieId);

        $this->creerAnnonce(
            'ObjetFiltreUnique',
            'Tanger',
            $categorieId
        );

        $this->creerAnnonce(
            'ObjetFiltreUniqueArchive',
            'Tanger',
            $categorieId,
            'active',
            1
        );

        $this->creerAnnonce(
            'ObjetFiltreUniqueExpire',
            'Tanger',
            $categorieId,
            'active',
            0,
            now()->subDay()->toDateString()
        );

        $this->creerAnnonce(
            'ObjetFiltreUniqueInactive',
            'Tanger',
            $categorieId,
            'inactive'
        );

        $response = $this->getJson(
            '/api/recherche?q=ObjetFiltreUnique'
        );

        $response->assertStatus(200);

        $noms = array_column($response->json('data'), 'nom');

        $this->assertContains('ObjetFiltreUnique', $noms);
        $this->assertNotContains('ObjetFiltreUniqueArchive', $noms);
        $this->assertNotContains('ObjetFiltreUniqueExpire', $noms);
        $this->assertNotContains('ObjetFiltreUniqueInactive', $noms);
    }

    public function test_recherche_et_detail_masquent_une_annonce_avant_sa_date_debut(): void
    {
        $categorieId = DB::table('categories')->value('id');
        $this->assertNotNull($categorieId);

        $annonceId = $this->creerAnnonce(
            'ObjetPasEncoreDisponible',
            'Tanger',
            $categorieId,
            'active',
            0,
            now()->addDays(30)->toDateString(),
            now()->addDay()->toDateString()
        );

        $response = $this->getJson('/api/recherche?q=ObjetPasEncoreDisponible')
            ->assertOk();

        $this->assertNotContains(
            'ObjetPasEncoreDisponible',
            array_column($response->json('data'), 'nom')
        );
        $this->getJson("/api/recherche/{$annonceId}")->assertNotFound();
    }

    public function test_annonce_reapparait_apres_refus_et_reste_cachee_jusqua_fin_apres_confirmation(): void
    {
        $categorieId = DB::table('categories')->value('id');
        $this->assertNotNull($categorieId);

        $annonceId = $this->creerAnnonce(
            'ObjetReserveUnique',
            'Tanger',
            $categorieId
        );
        $client = $this->creerClient();
        $reservationId = $this->creerReservation(
            $annonceId,
            $client->id,
            'en_attente',
            now()->addDays(2)->toDateString(),
            now()->addDays(4)->toDateString()
        );

        $response = $this->getJson('/api/recherche?q=ObjetReserveUnique')
            ->assertOk();
        $this->assertNotContains(
            'ObjetReserveUnique',
            array_column($response->json('data'), 'nom')
        );
        $this->getJson("/api/recherche/{$annonceId}")->assertNotFound();

        DB::table('reservations')
            ->where('id', $reservationId)
            ->update(['statut' => 'refusee']);

        $this->getJson("/api/recherche/{$annonceId}")->assertOk();

        DB::table('reservations')
            ->where('id', $reservationId)
            ->update([
                'statut' => 'confirmee',
                'date_fin' => now()->addDay()->toDateString(),
            ]);
        $this->getJson("/api/recherche/{$annonceId}")->assertNotFound();

        DB::table('reservations')
            ->where('id', $reservationId)
            ->update([
                'date_debut' => now()->subDays(2)->toDateString(),
                'date_fin' => now()->subDay()->toDateString(),
            ]);
        $this->getJson("/api/recherche/{$annonceId}")->assertOk();
    }

    public function test_demande_en_attente_cache_lannonce_et_bloque_une_seconde_demande(): void
    {
        $categorieId = DB::table('categories')->value('id');
        $this->assertNotNull($categorieId);

        $annonceId = $this->creerAnnonce(
            'ObjetUneSeuleDemande',
            'Tanger',
            $categorieId
        );
        $client = $this->creerClient();
        Sanctum::actingAs($client);

        $premiereDemande = [
            'annonce_id' => $annonceId,
            'date_debut' => now()->addDays(2)->toDateString(),
            'date_fin' => now()->addDays(4)->toDateString(),
            'mode_recuperation' => 'main',
            'mode_retour' => 'main',
        ];

        $this->postJson('/api/reservations', $premiereDemande)
            ->assertCreated();

        $response = $this->getJson('/api/recherche?q=ObjetUneSeuleDemande')
            ->assertOk();
        $this->assertNotContains(
            'ObjetUneSeuleDemande',
            array_column($response->json('data'), 'nom')
        );
        $this->getJson("/api/recherche/{$annonceId}")->assertNotFound();

        $this->postJson('/api/reservations', array_merge($premiereDemande, [
            'date_debut' => now()->addDays(10)->toDateString(),
            'date_fin' => now()->addDays(12)->toDateString(),
        ]))
            ->assertStatus(409)
            ->assertJsonPath(
                'message',
                'Cet objet a déjà une demande en attente ou une réservation en cours.'
            );
    }

    public function test_le_tarif_de_livraison_enregistre_est_applique_a_chaque_trajet(): void
    {
        $categorie = DB::table('categories')->value('id');
        \Illuminate\Support\Facades\Storage::fake('public');
        $uploadApi = \Mockery::mock(\Cloudinary\Api\Upload\UploadApi::class);
        $uploadApi->shouldReceive('upload')
            ->once()
            ->andReturn(new \Cloudinary\Api\ApiResponse([
                'secure_url' => 'https://res.cloudinary.com/test/image/upload/livraison',
                'public_id' => 'kritool/objets/livraison',
            ], ['x-featureratelimit-reset' => ['0']]));
        $cloudinary = \Mockery::mock(\Cloudinary\Cloudinary::class);
        $cloudinary->shouldReceive('uploadApi')->andReturn($uploadApi);
        $this->app->instance(\Cloudinary\Cloudinary::class, $cloudinary);

        Sanctum::actingAs($this->partenaire);
        $publication = $this->postJson('/api/partenaire/annonces', [
            'nom' => 'Livraison à 20 MAD',
            'categorie_id' => $categorie,
            'description' => 'Un équipement avec livraison par trajet.',
            'etat' => 'bon',
            'caution' => 100,
            'prix_par_jour' => 50,
            'ville' => 'Tanger',
            'date_dispo_debut' => now()->toDateString(),
            'date_dispo_fin' => now()->addDays(30)->toDateString(),
            'livraison_possible' => 1,
            'frais_livraison' => 20,
            'photos' => [\Illuminate\Http\UploadedFile::fake()->create('photo.jpg', 100, 'image/jpeg')],
        ])->assertCreated();
        $annonce = DB::table('annonces')->where('objet_id', $publication->json('annonce.objet_id'))->value('id');
        $this->patchJson('/api/partenaire/annonces/' . $annonce, ['livraison_possible' => 1, 'frais_livraison' => -1])
            ->assertUnprocessable();
        $this->patchJson('/api/partenaire/annonces/' . $annonce, ['livraison_possible' => 1, 'frais_livraison' => 20])
            ->assertOk();
        $client = $this->creerClient();
        Sanctum::actingAs($client);

        foreach ([['main', 'main', 0], ['livraison', 'main', 20], ['livraison', 'livraison', 40]] as [$aller, $retour, $frais]) {
            $id = $this->postJson('/api/reservations', [
                'annonce_id' => $annonce,
                'date_debut' => now()->addDay()->toDateString(),
                'date_fin' => now()->addDay()->toDateString(),
                'mode_recuperation' => $aller,
                'mode_retour' => $retour,
                'frais_livraison' => 1,
                'quantite' => 9,
                'mode_paiement' => 'en_ligne',
            ])->assertCreated()->assertJsonPath('reservation.frais_livraison', $frais)
                ->assertJsonPath('reservation.prix_total', 50)->json('reservation.reservation_id');
            DB::table('reservations')->where('id', $id)->update(['statut' => 'annulee']);
        }

        Sanctum::actingAs($this->partenaire);
        $this->patchJson('/api/partenaire/annonces/' . $annonce, ['frais_livraison' => 0])->assertOk();
        $this->assertDatabaseHas('reservations', ['id' => $id, 'frais_livraison' => 40, 'mode_paiement' => 'en_ligne']);
    }

    public function test_un_compte_partenaire_et_client_ne_peut_reserver_que_chez_un_autre_partenaire(): void
    {
        $categorieId = DB::table('categories')->value('id');
        $this->assertNotNull($categorieId);

        $compte = $this->creerClient();
        $compte->update(['roles' => ['partenaire', 'client']]);
        $annoncePropre = $this->creerAnnonce('Objet propre', 'Tanger', $categorieId, partenaireId: $compte->id);
        $annonceAutre = $this->creerAnnonce('Objet autre partenaire', 'Tanger', $categorieId);

        Sanctum::actingAs($compte);
        $this->getJson('/api/profile')
            ->assertOk()
            ->assertJsonPath('id', $compte->id)
            ->assertJsonPath('role', 'client');
        $this->getJson("/api/recherche/{$annoncePropre}")
            ->assertOk()
            ->assertJsonPath('partenaire_id', $compte->id);

        $demande = [
            'annonce_id' => $annoncePropre,
            'partenaire_id' => $this->partenaire->id,
            'client_id' => $this->partenaire->id,
            'date_debut' => now()->addDay()->toDateString(),
            'date_fin' => now()->addDays(2)->toDateString(),
            'mode_recuperation' => 'main',
            'mode_retour' => 'main',
        ];
        $reservationsAvant = DB::table('reservations')->count();
        $notificationsAvant = DB::table('notifications')->count();

        $this->postJson('/api/reservations', $demande)
            ->assertForbidden()
            ->assertJsonPath('message', 'Vous ne pouvez pas réserver votre propre équipement.');
        $this->assertDatabaseCount('reservations', $reservationsAvant);
        $this->assertDatabaseCount('notifications', $notificationsAvant);

        $demande['annonce_id'] = $annonceAutre;
        $demande['partenaire_id'] = $compte->id;
        $this->postJson('/api/reservations', $demande)->assertCreated();
        $this->assertDatabaseHas('reservations', [
            'annonce_id' => $annonceAutre,
            'client_id' => $compte->id,
        ]);
    }

    public function test_detail_public_retourne_une_annonce_active(): void
    {
        $categorieId = DB::table('categories')->value('id');
        $this->assertNotNull($categorieId);

        $annonceId = $this->creerAnnonce(
            'ObjetDetailUnique',
            'Tanger',
            $categorieId
        );

        $objetId = DB::table('annonces')->where('id', $annonceId)->value('objet_id');
        DB::table('objets')->where('id', $objetId)->update([
            'photo' => 'objets/test/photo.jpg',
            'marque' => 'Bosch',
            'modele' => 'GSB',
        ]);
        DB::table('annonces')->where('id', $annonceId)->update([
            'latitude' => 35.7595,
            'longitude' => -5.834,
            'livraison_possible' => 1,
            'frais_livraison' => 20,
        ]);

        $this->getJson("/api/recherche/{$annonceId}")
            ->assertOk()
            ->assertJsonPath('annonce_id', $annonceId)
            ->assertJsonPath('nom', 'ObjetDetailUnique')
            ->assertJsonPath('marque', 'Bosch')
            ->assertJsonPath('modele', 'GSB')
            ->assertJsonPath('ville', 'Tanger')
            ->assertJsonPath('livraison_possible', true)
            ->assertJsonPath('frais_livraison', 20)
            ->assertJsonPath('latitude', 35.7595)
            ->assertJsonPath('longitude', -5.834);
    }

    public function test_detail_public_masque_les_annonces_inactives_archivees_ou_expirees(): void
    {
        $categorieId = DB::table('categories')->value('id');
        $this->assertNotNull($categorieId);

        $inactiveId = $this->creerAnnonce(
            'ObjetDetailInactive',
            'Tanger',
            $categorieId,
            'inactive'
        );
        $archivedId = $this->creerAnnonce(
            'ObjetDetailArchive',
            'Tanger',
            $categorieId,
            'archivee'
        );
        $expiredId = $this->creerAnnonce(
            'ObjetDetailExpire',
            'Tanger',
            $categorieId,
            'active',
            0,
            now()->subDay()->toDateString()
        );

        foreach ([$inactiveId, $archivedId, $expiredId] as $annonceId) {
            $this->getJson("/api/recherche/{$annonceId}")
                ->assertNotFound()
                ->assertJsonPath('message', 'Annonce introuvable.');
        }
    }


    public function test_liste_des_villes_propose_des_villes_marocaines_canonisees(): void
    {
        $villes = $this->getJson('/api/recherche/villes')
            ->assertOk()
            ->json();

        $this->assertContains('Casablanca', $villes);
        $this->assertContains('Rabat', $villes);
        $this->assertContains('Tanger', $villes);
        $this->assertContains('Tétouan', $villes);
        $this->assertNotContains('Tétuan', $villes);
        $this->assertNotContains('Tetouan', $villes);
    }

    public function test_recherche_tetouan_inclut_les_anciennes_variantes_du_nom(): void
    {
        $categorieId = DB::table('categories')->value('id');
        $this->assertNotNull($categorieId);
        $annonceId = $this->creerAnnonce('ObjetVilleAlias', 'Tétuan', $categorieId);

        $this->getJson('/api/recherche?q=ObjetVilleAlias&ville=Tétouan')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.annonce_id', $annonceId);
    }

    public function test_fiche_annonce_affiche_seulement_les_avis_publies_sur_l_objet(): void
    {
        $categorieId = DB::table('categories')->value('id');
        $this->assertNotNull($categorieId);
        $annonceId = $this->creerAnnonce('ObjetAvecAvis', 'Tanger', $categorieId);
        $clients = [$this->creerClient(), $this->creerClient(), $this->creerClient()];

        foreach ([
            [$clients[0], 5, 'Très bon état.', true, now()->subDay()],
            [$clients[1], 3, 'Quelques traces, mais fonctionne bien.', true, now()],
            [$clients[2], 1, 'Avis non publié.', false, now()->addDay()],
        ] as [$client, $note, $commentaire, $visible, $dateReponse]) {
            $reservationId = $this->creerReservation(
                $annonceId,
                $client->id,
                'terminee',
                now()->subDays(5)->toDateString(),
                now()->subDays(2)->toDateString()
            );

            DB::table('evaluations')->insert([
                'reservation_id' => $reservationId,
                'auteur_id' => $client->id,
                'cible_id' => $this->partenaire->id,
                'type_evaluation' => 'client_vers_partenaire',
                'note_objet' => $note,
                'note_personne' => 5,
                'commentaire' => 'Avis sur le partenaire.',
                'commentaire_objet' => $commentaire,
                'token' => Str::random(32),
                'date_demande' => now(),
                'date_reponse' => $dateReponse,
                'visible' => $visible,
            ]);
        }

        $this->getJson("/api/recherche/{$annonceId}")
            ->assertOk()
            ->assertJsonCount(2, 'avis_objet')
            ->assertJsonPath('avis_objet.0.note', 3)
            ->assertJsonPath('avis_objet.0.commentaire', 'Quelques traces, mais fonctionne bien.')
            ->assertJsonPath('avis_objet.0.auteur', $clients[1]->surnom)
            ->assertJsonPath('avis_objet.1.note', 5)
            ->assertJsonPath('avis_objet.1.auteur', $clients[0]->surnom);
    }


    public function test_liste_des_categories(): void
    {
        $response = $this->getJson('/api/recherche/categories');

        $response->assertStatus(200)
            ->assertJsonStructure([
                '*' => [
                    'id',
                    'nom',
                    'icone',
                ],
            ]);
    }


    public function test_recherche_refuse_parametres_invalides(): void
    {
        $response = $this->getJson(
            '/api/recherche?tri=incorrect&par_page=100'
        );

        $response->assertStatus(422);
    }
}
