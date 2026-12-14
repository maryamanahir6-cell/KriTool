<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReclamationPartenaireTest extends TestCase
{
    use DatabaseTransactions;

    private function creerUtilisateur(string $role): Utilisateur
    {
        $unique = (string) Str::uuid();

        return Utilisateur::create([
            'nom' => 'Test',
            'prenom' => ucfirst($role),
            'surnom' => $role . '_' . $unique,
            'email' => $unique . '@example.com',
            'mot_de_passe' => Hash::make('Password123'),
            'telephone' => '0600000000',
            'adresse' => 'Adresse test',
            'ville' => 'Tanger',
            'role' => $role,
            'double_auth_active' => false,
        ]);
    }

    private function creerReservation(
        Utilisateur $partenaire,
        Utilisateur $client,
        string $statut = 'confirmee'
    ): int {
        $categorieId = DB::table('categories')->value('id');
        $this->assertNotNull($categorieId, 'La base de test doit contenir au moins une catégorie.');

        $objetId = DB::table('objets')->insertGetId([
            'partenaire_id' => $partenaire->id,
            'categorie_id' => $categorieId,
            'nom' => 'Objet réclamation ' . Str::random(8),
            'etat' => 'bon',
            'quantite' => 2,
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
            'statut' => 'active',
            'created_at' => now(),
        ]);

        return DB::table('reservations')->insertGetId([
            'annonce_id' => $annonceId,
            'client_id' => $client->id,
            'quantite' => 1,
            'date_debut' => now()->addDays(2)->toDateString(),
            'date_fin' => now()->addDays(4)->toDateString(),
            'prix_total' => 100,
            'livraison_aller' => 0,
            'livraison_retour' => 0,
            'frais_livraison' => 0,
            'statut' => $statut,
            'date_retour' => $statut === 'terminee' ? now() : null,
            'etat_retour' => $statut === 'terminee' ? 'conforme' : null,
            'caution_montant' => 100,
            'created_at' => now(),
        ]);
    }

    private function donneesReclamation(int $reservationId): array
    {
        return [
            'reservation_id' => $reservationId,
            'type' => 'autre',
            'sujet' => 'Problème lors de la location',
            'description' => 'Description assez longue pour satisfaire la validation.',
        ];
    }

    public function test_partenaire_ne_recoit_que_ses_dossiers_eligibles_sans_reclamation_existante(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $autrePartenaire = $this->creerUtilisateur('partenaire');

        $confirmee = $this->creerReservation($partenaire, $client, 'confirmee');
        $terminee = $this->creerReservation($partenaire, $client, 'terminee');
        $annuleeAvecReclamation = $this->creerReservation($partenaire, $client, 'annulee');
        $this->creerReservation($partenaire, $client, 'en_attente');
        $etrangere = $this->creerReservation($autrePartenaire, $client, 'confirmee');

        DB::table('reclamations')->insert([
            'reservation_id' => $annuleeAvecReclamation,
            'auteur_id' => $partenaire->id,
            'cible_id' => $client->id,
            'type' => 'autre',
            'sujet' => 'Déjà signalé',
            'description' => 'Cette réservation a déjà une réclamation.',
            'statut' => 'en_cours',
            'created_at' => now(),
        ]);

        Sanctum::actingAs($partenaire);
        $dossiers = $this->getJson('/api/reclamations/reservations')
            ->assertOk()
            ->assertJsonCount(2)
            ->json();

        $ids = array_column($dossiers, 'id');
        $this->assertContains($confirmee, $ids);
        $this->assertContains($terminee, $ids);
        $this->assertNotContains($annuleeAvecReclamation, $ids);
        $this->assertNotContains($etrangere, $ids);
    }

    public function test_partenaire_depose_une_reclamation_et_ne_peut_pas_en_deposer_une_seconde(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $admin = Utilisateur::where('role', 'admin')->firstOrFail();
        $reservationId = $this->creerReservation($partenaire, $client);

        Sanctum::actingAs($partenaire);
        $reponse = $this->postJson('/api/reclamations', $this->donneesReclamation($reservationId))
            ->assertCreated()
            ->assertJsonPath('reclamation.statut', 'en_cours')
            ->assertJsonPath('reclamation.reservation_reference', 'RES-' . $reservationId);

        $reclamationId = $reponse->json('reclamation.id');
        $this->assertDatabaseHas('reclamations', [
            'id' => $reclamationId,
            'auteur_id' => $partenaire->id,
            'cible_id' => $client->id,
            'reservation_id' => $reservationId,
            'decision' => null,
        ]);
        $this->assertDatabaseHas('notifications', [
            'utilisateur_id' => $admin->id,
            'type' => 'reclamation',
            'reclamation_id' => $reclamationId,
        ]);

        $this->postJson('/api/reclamations', $this->donneesReclamation($reservationId))
            ->assertUnprocessable();
    }

    public function test_partenaire_ne_peut_pas_reclamer_sur_une_reservation_etrangere_ou_non_eligible(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $autrePartenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $reservationEtrangere = $this->creerReservation($autrePartenaire, $client);
        $reservationEnAttente = $this->creerReservation($partenaire, $client, 'en_attente');
        $nombreReclamations = DB::table('reclamations')->count();

        Sanctum::actingAs($partenaire);
        $this->postJson('/api/reclamations', $this->donneesReclamation($reservationEtrangere))
            ->assertNotFound();
        $this->postJson('/api/reclamations', $this->donneesReclamation($reservationEnAttente))
            ->assertUnprocessable();
        $this->assertSame($nombreReclamations, DB::table('reclamations')->count());
    }

    public function test_seul_l_auteur_peut_consulter_le_suivi_et_le_detail_de_sa_reclamation(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');
        $reservationId = $this->creerReservation($partenaire, $client);

        Sanctum::actingAs($partenaire);
        $reponse = $this->postJson('/api/reclamations', $this->donneesReclamation($reservationId))
            ->assertCreated();
        $reclamationId = $reponse->json('reclamation.id');

        $this->getJson('/api/reclamations?statut=en_cours')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.id', $reclamationId);
        $this->getJson('/api/reclamations/' . $reclamationId)
            ->assertOk()
            ->assertJsonPath('id', $reclamationId);

        Sanctum::actingAs($client);
        $this->getJson('/api/reclamations')->assertOk()->assertJsonCount(0);
        $this->getJson('/api/reclamations/' . $reclamationId)->assertNotFound();
    }
}
