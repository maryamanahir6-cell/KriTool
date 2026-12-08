<?php

namespace Tests\Feature;

use App\Models\Utilisateur;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PartenaireDemandesTest extends TestCase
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

    private function creerReservationPour(
        Utilisateur $partenaire,
        Utilisateur $client
    ): int {
        $categorieId = DB::table('categories')->value('id');

        $this->assertNotNull(
            $categorieId,
            'La base de test doit contenir au moins une catégorie.'
        );

        $objetId = DB::table('objets')->insertGetId([
            'partenaire_id' => $partenaire->id,
            'categorie_id' => $categorieId,
            'nom' => 'Objet demande ' . Str::random(6),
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
            'statut' => 'en_attente',
            'caution_montant' => 100,
            'created_at' => now(),
        ]);
    }

    public function test_partenaire_liste_uniquement_les_demandes_de_ses_annonces(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $autrePartenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');

        $reservationId = $this->creerReservationPour(
            $partenaire,
            $client
        );

        $this->creerReservationPour(
            $autrePartenaire,
            $client
        );

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/demandes')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.id', $reservationId);
    }

    public function test_partenaire_affiche_le_detail_de_sa_demande(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');

        $reservationId = $this->creerReservationPour(
            $partenaire,
            $client
        );

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/demandes/' . $reservationId)
            ->assertOk()
            ->assertJsonPath('reference', 'RES-' . $reservationId)
            ->assertJsonPath('client.surnom', $client->surnom);
    }

    public function test_partenaire_ne_peut_pas_voir_demande_d_un_autre_partenaire(): void
    {
        $partenaire = $this->creerUtilisateur('partenaire');
        $autrePartenaire = $this->creerUtilisateur('partenaire');
        $client = $this->creerUtilisateur('client');

        $reservationId = $this->creerReservationPour(
            $autrePartenaire,
            $client
        );

        Sanctum::actingAs($partenaire);

        $this->getJson('/api/partenaire/demandes/' . $reservationId)
            ->assertNotFound();
    }

    public function test_un_client_ne_peut_pas_acceder_aux_demandes_partenaire(): void
    {
        $client = $this->creerUtilisateur('client');

        Sanctum::actingAs($client);

        $this->getJson('/api/partenaire/demandes')
            ->assertForbidden();
    }
}
