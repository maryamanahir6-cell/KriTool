<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Date;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartenaireNotificationTest extends TestCase
{
    use DatabaseTransactions;

    protected function tearDown(): void
    {
        Date::setTestNow();
        parent::tearDown();
    }

    private function creerPartenaire(): Utilisateur
    {
        $unique = (string) Str::uuid();
        $id = DB::table('utilisateurs')->insertGetId([
            'nom' => 'Test',
            'prenom' => 'Partenaire',
            'surnom' => 'notif_' . $unique,
            'email' => $unique . '@example.com',
            'mot_de_passe' => Hash::make('Password123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tanger',
            'role' => 'partenaire',
            'double_auth_active' => false,
            'created_at' => now(),
        ]);

        return Utilisateur::findOrFail($id);
    }

    private function creerNotification(
        int $utilisateurId,
        string $type = 'demande_reservation',
        bool $lu = false,
        ?int $reclamationId = null
    ): int {
        return DB::table('notifications')->insertGetId([
            'utilisateur_id' => $utilisateurId,
            'type' => $type,
            'reclamation_id' => $reclamationId,
            'message' => 'Notification de test',
            'lu' => $lu ? 1 : 0,
            'created_at' => now(),
        ]);
    }

    public function test_premium_proche_de_son_expiration_cree_une_notification_unique(): void
    {
        Date::setTestNow('2026-12-15 10:00:00');

        $partenaire = $this->creerPartenaire();
        $categorieId = DB::table('categories')->value('id');

        $objetId = DB::table('objets')->insertGetId([
            'partenaire_id' => $partenaire->id,
            'categorie_id' => $categorieId,
            'nom' => 'Perceuse Premium',
            'description' => 'Objet utilisé pour tester l’expiration Premium.',
            'etat' => 'bon',
            'caution' => 100,
            'archive' => 0,
            'created_at' => now(),
        ]);

        $annonceId = DB::table('annonces')->insertGetId([
            'objet_id' => $objetId,
            'prix_par_jour' => 50,
            'ville' => 'Tanger',
            'date_dispo_debut' => now()->toDateString(),
            'date_dispo_fin' => now()->addDays(30)->toDateString(),
            'livraison_possible' => 0,
            'frais_livraison' => 0,
            'statut' => 'active',
            'premium_debut' => now()->subDays(7)->toDateString(),
            'premium_fin' => now()->addDays(3)->toDateString(),
            'created_at' => now(),
        ]);

        $this->artisan('premium:notifier-expiration')->assertSuccessful();
        $this->artisan('premium:notifier-expiration')->assertSuccessful();

        $this->assertDatabaseHas('notifications', [
            'utilisateur_id' => $partenaire->id,
            'annonce_id' => $annonceId,
            'type' => 'premium_expiration_proche',
            'lu' => 0,
        ]);

        $this->assertSame(1, DB::table('notifications')
            ->where('utilisateur_id', $partenaire->id)
            ->where('annonce_id', $annonceId)
            ->where('type', 'premium_expiration_proche')
            ->count());
        Date::setTestNow('2026-12-29 10:00:00');
        DB::table('annonces')->where('id', $annonceId)->update(['premium_fin' => now()->addDays(3)->toDateString()]);
        $this->artisan('premium:notifier-expiration')->assertSuccessful();
        $this->artisan('premium:notifier-expiration')->assertSuccessful();
        $this->assertSame(2, DB::table('notifications')->where('annonce_id', $annonceId)
            ->where('utilisateur_id', $partenaire->id)->where('type', 'premium_expiration_proche')->count());
    }

    public function test_notification_de_reclamation_est_visible_seulement_auteur_et_admin(): void
    {
        $reclamation = DB::table('reclamations')->orderBy('id')->first();
        $this->assertNotNull($reclamation);

        $auteur = Utilisateur::findOrFail($reclamation->auteur_id);
        $cible = Utilisateur::findOrFail($reclamation->cible_id);
        $notificationCibleId = $this->creerNotification(
            $cible->id,
            'reclamation',
            false,
            $reclamation->id
        );
        $notificationsNonLues = DB::table('notifications')
            ->where('utilisateur_id', $cible->id)
            ->where('lu', 0)
            ->where('type', '!=', 'reclamation')
            ->count();

        Sanctum::actingAs($cible);

        $routeCible = $cible->role === 'partenaire' ? '/api/partenaire/notifications' : '/api/notifications';
        $reponseCible = $this->getJson($routeCible)->assertOk();
        $idsCible = array_column($reponseCible->json('notifications.data'), 'id');
        $this->assertNotContains($notificationCibleId, $idsCible);

        $this->getJson($routeCible . '/count-non-lues')
            ->assertOk()
            ->assertJsonPath('total_non_lues', $notificationsNonLues);

        $this->patchJson($routeCible . '/lire-toutes')->assertOk();
        $this->assertDatabaseHas('notifications', [
            'id' => $notificationCibleId,
            'lu' => 0,
        ]);

        $notificationAuteurId = $this->creerNotification(
            $auteur->id,
            'reclamation',
            false,
            $reclamation->id
        );

        Sanctum::actingAs($auteur);

        $routeAuteur = $auteur->role === 'partenaire' ? '/api/partenaire/notifications' : '/api/notifications';
        $this->getJson($routeAuteur)
            ->assertOk()
            ->assertJsonFragment([
                'id' => $notificationAuteurId,
                'type' => 'reclamation',
            ]);
    }

    public function test_un_compte_a_deux_roles_garde_des_notifications_et_reclamations_distinctes(): void
    {
        $compte = $this->creerPartenaire();
        $compte->update(['roles' => ['partenaire', 'client']]);
        $tiers = $this->creerPartenaire();
        $creerDossier = function (int $client, int $partenaire) use ($compte, $tiers): array {
            $objet = DB::table('objets')->insertGetId([
                'partenaire_id' => $partenaire,
                'categorie_id' => DB::table('categories')->value('id'),
                'nom' => 'Perceuse pour test des notifications',
                'etat' => 'bon',
            ]);
            $annonce = DB::table('annonces')->insertGetId([
                'objet_id' => $objet,
                'prix_par_jour' => 50,
                'ville' => 'Tanger',
                'date_dispo_debut' => now()->toDateString(),
                'date_dispo_fin' => now()->addDays(5)->toDateString(),
                'statut' => 'active',
            ]);
            $reservation = DB::table('reservations')->insertGetId([
                'annonce_id' => $annonce,
                'client_id' => $client,
                'date_debut' => now()->toDateString(),
                'date_fin' => now()->addDay()->toDateString(),
                'prix_total' => 100,
                'statut' => 'confirmee',
            ]);
            $reclamation = DB::table('reclamations')->insertGetId([
                'reservation_id' => $reservation,
                'auteur_id' => $compte->id,
                'cible_id' => $tiers->id,
                'type' => 'paiement',
                'sujet' => 'Sujet de test',
                'description' => 'Description de la réclamation pour ce test.',
                'statut' => 'resolue',
            ]);

            return [$reservation, $reclamation];
        };

        [$locationClient, $dossierClient] = $creerDossier($compte->id, $tiers->id);
        [$locationPartenaire, $dossierPartenaire] = $creerDossier($tiers->id, $compte->id);
        $notificationClient = $this->creerNotification($compte->id, 'reclamation', reclamationId: $dossierClient);
        $notificationPartenaire = $this->creerNotification($compte->id, 'reclamation', reclamationId: $dossierPartenaire);
        $historique = $this->creerNotification($compte->id, 'reclamation');
        $confirmation = $this->creerNotification($compte->id, 'reservation');
        $demande = $this->creerNotification($compte->id, 'demande_reservation');
        DB::table('notifications')->where('id', $confirmation)->update(['reservation_id' => $locationClient]);
        DB::table('notifications')->where('id', $demande)->update(['reservation_id' => $locationPartenaire]);

        Sanctum::actingAs($compte);
        $client = '/api/notifications';
        $partenaire = '/api/partenaire/notifications';
        $donneesClient = $this->getJson($client)->assertOk()->assertJsonPath('non_lues', 3)->json('notifications.data');
        $donneesPartenaire = $this->getJson($partenaire)->assertOk()->assertJsonPath('non_lues', 2)->json('notifications.data');
        $this->assertEqualsCanonicalizing([$notificationClient, $historique, $confirmation], array_column($donneesClient, 'id'));
        $this->assertEqualsCanonicalizing([$notificationPartenaire, $demande], array_column($donneesPartenaire, 'id'));

        $cloche = $this->getJson('/api/client/dashboard')->assertOk()
            ->assertJsonPath('notifications.unreadCount', 3)->json('notifications.items');
        $liens = array_column($cloche, 'href', 'notificationId');
        $this->assertSame('/dashboard/claims?reclamation=' . $dossierClient, $liens[$notificationClient]);
        $this->assertSame('/dashboard/claims', $liens[$historique]);
        $this->assertArrayNotHasKey($notificationPartenaire, $liens);

        $this->getJson('/api/reclamations?statut=resolue&espace=client')->assertOk()
            ->assertJsonCount(1)->assertJsonPath('0.id', $dossierClient);
        $this->getJson('/api/reclamations/' . $dossierPartenaire . '?espace=client')->assertNotFound();
        $this->getJson('/api/reclamations/' . $dossierPartenaire . '?espace=partenaire')->assertOk()
            ->assertJsonPath('statut', 'resolue');

        $this->patchJson($client . '/' . $notificationPartenaire . '/lire')->assertNotFound();
        $this->patchJson($partenaire . '/' . $notificationPartenaire . '/lire')->assertOk();
        $this->patchJson($client . '/lire-toutes')->assertOk();
        $this->getJson($client . '/count-non-lues')->assertOk()->assertJsonPath('total_non_lues', 0);
        $this->getJson($partenaire . '/count-non-lues')->assertOk()->assertJsonPath('total_non_lues', 1);

        $compte->update(['role' => 'client']);
        Sanctum::actingAs($compte);
        $this->getJson($partenaire)->assertOk()->assertJsonPath('non_lues', 1)->assertJsonCount(2, 'notifications.data');
    }

    public function test_partenaire_recupere_ses_notifications_et_le_nombre_non_lues(): void
    {
        $partenaire = $this->creerPartenaire();

        $this->creerNotification(
            $partenaire->id,
            'demande_reservation',
            false
        );

        $this->creerNotification(
            $partenaire->id,
            'reservation',
            true
        );

        $autrePartenaire = $this->creerPartenaire();

        $this->creerNotification(
            $autrePartenaire->id,
            'annulation',
            false
        );

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/notifications')
            ->assertOk()
            ->assertJsonPath('total', 2)
            ->assertJsonPath('non_lues', 1)
            ->assertJsonCount(2, 'notifications.data');
    }

    public function test_partenaire_filtre_les_notifications_non_lues_par_categorie(): void
    {
        $partenaire = $this->creerPartenaire();

        $this->creerNotification(
            $partenaire->id,
            'demande_reservation',
            false
        );

        $this->creerNotification(
            $partenaire->id,
            'reservation',
            true
        );

        $this->creerNotification(
            $partenaire->id,
            'evaluation',
            false
        );

        Sanctum::actingAs($partenaire);

        $this->getJson(
            '/api/partenaire/notifications?categorie=reservations&lecture=non_lues'
        )
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath(
                'notifications.data.0.type',
                'demande_reservation'
            )
            ->assertJsonPath(
                'notifications.data.0.categorie',
                'reservations'
            );
    }

    public function test_partenaire_compte_les_notifications_non_lues(): void
    {
        $partenaire = $this->creerPartenaire();

        $this->creerNotification(
            $partenaire->id,
            'demande_reservation',
            false
        );

        $this->creerNotification(
            $partenaire->id,
            'reservation',
            false
        );

        $this->creerNotification(
            $partenaire->id,
            'annulation',
            true
        );

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/notifications/count-non-lues')
            ->assertOk()
            ->assertJsonPath('total_non_lues', 2);
    }

    public function test_partenaire_marque_une_notification_comme_lue(): void
    {
        $partenaire = $this->creerPartenaire();

        $notificationId = $this->creerNotification($partenaire->id);

        Sanctum::actingAs($partenaire);

        $this->patchJson(
            '/api/partenaire/notifications/' . $notificationId . '/lire'
        )->assertOk();

        $this->assertDatabaseHas('notifications', [
            'id' => $notificationId,
            'utilisateur_id' => $partenaire->id,
            'lu' => 1,
        ]);
    }

    public function test_partenaire_marque_toutes_les_notifications_comme_lues(): void
    {
        $partenaire = $this->creerPartenaire();

        $this->creerNotification(
            $partenaire->id,
            'demande_reservation',
            false
        );

        $this->creerNotification(
            $partenaire->id,
            'reservation',
            false
        );

        Sanctum::actingAs($partenaire);

        $this->patchJson(
            '/api/partenaire/notifications/lire-toutes'
        )->assertOk();

        $this->assertSame(
            0,
            DB::table('notifications')
                ->where('utilisateur_id', $partenaire->id)
                ->where('lu', 0)
                ->count()
        );
    }

    public function test_partenaire_supprime_une_notification(): void
    {
        $partenaire = $this->creerPartenaire();

        $notificationId = $this->creerNotification($partenaire->id);

        Sanctum::actingAs($partenaire);

        $this->deleteJson(
            '/api/partenaire/notifications/' . $notificationId
        )->assertOk();

        $this->assertDatabaseMissing('notifications', [
            'id' => $notificationId,
        ]);
    }

    public function test_partenaire_ne_peut_pas_modifier_ou_supprimer_notification_d_un_autre_utilisateur(): void
    {
        $partenaire = $this->creerPartenaire();
        $autrePartenaire = $this->creerPartenaire();

        $notificationId = $this->creerNotification(
            $autrePartenaire->id
        );

        Sanctum::actingAs($partenaire);

        $this->patchJson(
            '/api/partenaire/notifications/' . $notificationId . '/lire'
        )->assertNotFound();

        $this->deleteJson(
            '/api/partenaire/notifications/' . $notificationId
        )->assertNotFound();

        $this->assertDatabaseHas('notifications', [
            'id' => $notificationId,
            'utilisateur_id' => $autrePartenaire->id,
            'lu' => 0,
        ]);
    }

    public function test_filtre_notification_invalide_est_refuse(): void
    {
        $partenaire = $this->creerPartenaire();

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/notifications?categorie=inconnue')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('categorie');
    }
}
