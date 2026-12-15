<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReclamationAdminTest extends TestCase
{
    use DatabaseTransactions;

    public function test_admin_liste_les_dossiers_par_page_et_ne_resume_que_les_comptes_avec_acceptation(): void
    {
        $admin = Utilisateur::where('role', 'admin')->firstOrFail();
        $reclamations = DB::table('reclamations')->orderBy('id')->get();
        $this->assertGreaterThanOrEqual(2, $reclamations->count());

        DB::table('reclamations')->update([
            'decision' => null,
            'statut' => 'en_cours',
            'resolue_at' => null,
        ]);
        $reclamationAcceptee = $reclamations->first();
        DB::table('reclamations')->where('id', $reclamationAcceptee->id)->update([
            'decision' => 'acceptee',
            'statut' => 'resolue',
        ]);

        Sanctum::actingAs($admin);

        $premierePage = $this->getJson('/api/admin/reclamations?per_page=1&page=1')
            ->assertOk()
            ->assertJsonStructure(['data', 'current_page', 'last_page', 'per_page', 'total'])
            ->assertJsonPath('per_page', 1)
            ->assertJsonPath('total', $reclamations->count())
            ->assertJsonCount(1, 'data');
        $deuxiemePage = $this->getJson('/api/admin/reclamations?per_page=1&page=2')
            ->assertOk()
            ->assertJsonCount(1, 'data');
        $this->assertNotSame(
            $premierePage->json('data.0.id'),
            $deuxiemePage->json('data.0.id')
        );

        $this->getJson('/api/admin/reclamations?statut=resolue&decision=acceptee')
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', (int) $reclamationAcceptee->id);
        $this->getJson('/api/admin/reclamations?q=REC-' . $reclamationAcceptee->id)
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('data.0.id', (int) $reclamationAcceptee->id);
        $this->getJson('/api/admin/reclamations?statut=invalide')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('statut');

        $comptes = $this->getJson('/api/admin/reclamations/comptes')
            ->assertOk()
            ->json('comptes');
        $this->assertSame(
            [(int) $reclamationAcceptee->cible_id],
            array_column($comptes, 'compte_id')
        );
    }

    public function test_un_partenaire_ne_peut_pas_utiliser_les_actions_admin(): void
    {
        $partenaire = Utilisateur::where('role', 'partenaire')->firstOrFail();
        $reclamation = DB::table('reclamations')->orderBy('id')->first();
        $this->assertNotNull($reclamation);

        Sanctum::actingAs($partenaire);
        $this->getJson('/api/admin/reclamations')->assertForbidden();
        $this->getJson('/api/admin/reclamations/comptes')->assertForbidden();
        $this->patchJson('/api/admin/reclamations/' . $reclamation->id . '/decision', [
            'decision' => 'acceptee',
        ])->assertForbidden();
        $this->patchJson('/api/admin/comptes/' . $partenaire->id . '/reactiver')
            ->assertForbidden();
    }

    public function test_admin_compte_seulement_les_reclamations_acceptees_et_les_traite(): void
    {
        $admin = Utilisateur::where('role', 'admin')->firstOrFail();
        $reclamations = DB::table('reclamations')->orderBy('id')->limit(2)->get();
        $this->assertCount(2, $reclamations);

        $cibleIds = $reclamations->pluck('cible_id')->unique();
        DB::table('reclamations')->whereIn('cible_id', $cibleIds)->update([
            'decision' => null,
            'statut' => 'en_cours',
            'resolue_at' => null,
        ]);
        DB::table('parametres')->where('cle', 'seuil_suspension')->update(['valeur' => '5']);

        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/reclamations')
            ->assertOk()
            ->assertJsonFragment([
                'id' => (int) $reclamations[0]->id,
                'decision' => null,
            ]);

        $this->patchJson('/api/admin/reclamations/' . $reclamations[0]->id . '/decision', [
            'decision' => 'acceptee',
        ])->assertOk()->assertJson([
            'statut' => 'resolue',
            'decision' => 'acceptee',
            'nombre_acceptees' => 1,
        ]);

        $this->patchJson('/api/admin/reclamations/' . $reclamations[1]->id . '/decision', [
            'decision' => 'refusee',
        ])->assertOk()->assertJson([
            'statut' => 'resolue',
            'decision' => 'refusee',
        ]);

        Sanctum::actingAs(Utilisateur::findOrFail($reclamations[0]->auteur_id));
        $this->getJson('/api/reclamations?statut=resolue')
            ->assertOk()
            ->assertJsonFragment([
                'reference' => 'REC-' . $reclamations[0]->id,
                'statut' => 'resolue',
            ]);

        $this->assertSame(
            1,
            DB::table('reclamations')
                ->whereIn('cible_id', $cibleIds)
                ->where('decision', 'acceptee')
                ->count()
        );
        Sanctum::actingAs($admin);
        $this->patchJson('/api/admin/reclamations/' . $reclamations[1]->id . '/decision', [
            'decision' => 'acceptee',
        ])->assertStatus(409);
    }

    public function test_le_seuil_suspend_le_compte_et_admin_peut_le_reactiver(): void
    {
        $admin = Utilisateur::where('role', 'admin')->firstOrFail();
        $modele = DB::table('reclamations')->orderBy('id')->first();
        $this->assertNotNull($modele);

        $cible = Utilisateur::findOrFail($modele->cible_id);
        $auteur = Utilisateur::findOrFail($modele->auteur_id);
        DB::table('reclamations')->where('cible_id', $cible->id)->update([
            'decision' => null,
            'statut' => 'en_cours',
            'resolue_at' => null,
        ]);
        DB::table('utilisateurs')->where('id', $cible->id)->update([
            'statut_compte' => 'actif',
            'motif_suspension' => null,
            'date_suspension' => null,
        ]);
        DB::table('parametres')->where('cle', 'seuil_suspension')->update(['valeur' => '5']);

        $ids = [];
        for ($i = 1; $i <= 5; $i++) {
            $ids[] = DB::table('reclamations')->insertGetId([
                'reservation_id' => $modele->reservation_id,
                'auteur_id' => $auteur->id,
                'cible_id' => $cible->id,
                'type' => 'autre',
                'sujet' => "Réclamation de test {$i}",
                'description' => 'Réclamation de test pour vérifier le seuil de suspension.',
                'statut' => 'en_cours',
                'created_at' => now(),
            ]);
        }

        Sanctum::actingAs($admin);
        foreach ($ids as $index => $id) {
            $response = $this->patchJson('/api/admin/reclamations/' . $id . '/decision', [
                'decision' => 'acceptee',
            ])->assertOk();
            if ($index === 4) {
                $response->assertJson([
                    'nombre_acceptees' => 5,
                    'statut_compte' => 'suspendu',
                    'suspendu_maintenant' => true,
                ]);
            }
        }

        $this->assertSame('suspendu', $cible->fresh()->statut_compte);

        Sanctum::actingAs($cible->fresh());
        $this->getJson('/api/reclamations')->assertForbidden();
        $this->getJson('/api/reclamations/reservations')->assertForbidden();

        Sanctum::actingAs($admin);
        $this->patchJson('/api/admin/comptes/' . $cible->id . '/reactiver')
            ->assertOk()
            ->assertJson(['statut_compte' => 'actif']);
        $this->assertSame('actif', $cible->fresh()->statut_compte);
    }
}
