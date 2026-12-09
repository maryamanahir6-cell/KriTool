<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartenaireNotificationTest extends TestCase
{
    use DatabaseTransactions;

    private function creerPartenaire(): Utilisateur
    {
        $unique = (string) Str::uuid();

        return Utilisateur::create([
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
        ]);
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

        $reponseCible = $this->getJson('/api/notifications')->assertOk();
        $idsCible = array_column($reponseCible->json('notifications.data'), 'id');
        $this->assertNotContains($notificationCibleId, $idsCible);

        $this->getJson('/api/notifications/count-non-lues')
            ->assertOk()
            ->assertJsonPath('total_non_lues', $notificationsNonLues);

        $this->patchJson('/api/notifications/lire-toutes')->assertOk();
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

        $this->getJson('/api/notifications')
            ->assertOk()
            ->assertJsonFragment([
                'id' => $notificationAuteurId,
                'type' => 'reclamation',
            ]);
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
