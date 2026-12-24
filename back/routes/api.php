<?php

use App\Http\Controllers\AbonnementNotificationController;
use App\Http\Controllers\Admin\PremiumAdminController;
use App\Http\Controllers\Admin\RevenusAdminController;
use App\Http\Controllers\Admin\TableauBordAdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\Client\DashboardController;
use App\Http\Controllers\Client\ProfilClientController;
use App\Http\Controllers\Client\ReservationController;
use App\Http\Controllers\Client\PaiementReservationController;
use App\Http\Controllers\EvaluationController;
use App\Http\Controllers\Partenaire\AnnonceController;
use App\Http\Controllers\Partenaire\DemandeController;
use App\Http\Controllers\Partenaire\NotificationController;
use App\Http\Controllers\Partenaire\PaiementPremiumController;
use App\Http\Controllers\Partenaire\PremiumController;
use App\Http\Controllers\Partenaire\ProfilPartenaireController;
use App\Http\Controllers\Partenaire\TableauBordPartenaireController;
use App\Http\Controllers\Partenaire\VersementController;
use App\Http\Controllers\ProfilPublicPartenaireController;
use App\Http\Controllers\RechercheController;
use App\Http\Controllers\ReclamationController;
use Illuminate\Support\Facades\Route;

Route::get('/evaluations/{token}', [EvaluationController::class, 'show'])
    ->where('token', '[a-f0-9]{32}');
Route::post('/evaluations/{token}', [EvaluationController::class, 'store'])
    ->where('token', '[a-f0-9]{32}')
    ->middleware('throttle:10,1');


Route::post('/inscription', [AuthController::class, 'inscription'])->middleware('throttle:10,1');
Route::post('/connexion', [AuthController::class, 'connexion'])->middleware('throttle:10,1');
Route::post('/2fa/verifier', [AuthController::class, 'verifierCode'])->middleware('throttle:10,1');
Route::post('/2fa/renvoyer', [AuthController::class, 'renvoyerCode'])->middleware('throttle:3,1');
Route::post('/mot-de-passe/envoyer-code', [AuthController::class, 'envoyerCodeReset'])->middleware('throttle:3,1');
Route::post('/mot-de-passe/verifier-code', [AuthController::class, 'verifierCodeReset'])->middleware('throttle:10,1');
Route::post('/mot-de-passe/reinitialiser', [AuthController::class, 'reinitialiserMotDePasse'])->middleware('throttle:5,1');
Route::post('/mot-de-passe/renvoyer-code', [AuthController::class, 'envoyerCodeReset'])->middleware('throttle:3,1');


Route::get('/recherche', [RechercheController::class, 'rechercher']);
Route::get('/recherche/villes', [RechercheController::class, 'villes']);
Route::get('/recherche/categories', [RechercheController::class, 'categories']);
Route::get('/recherche/{id}/disponibilites', [RechercheController::class, 'disponibilites'])->whereNumber('id');
Route::get('/recherche/{id}', [RechercheController::class, 'afficher'])->whereNumber('id');
Route::get('/partenaires/{id}/profil', [ProfilPublicPartenaireController::class, 'afficher'])
    ->whereNumber('id');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/deconnexion', [AuthController::class, 'deconnexion']);
    Route::get('/profile', [AuthController::class, 'profile']);
    Route::get('/client/profile/verification', [ProfilClientController::class, 'verification2faStatut']);
    Route::post('/client/profile/envoyer-code', [ProfilClientController::class, 'envoyerCode'])
        ->middleware('throttle:3,1');
    Route::post('/client/profile/verifier-code', [ProfilClientController::class, 'verifierCode'])
        ->middleware('throttle:5,1');
    Route::post('/client/profile/autoriser', [ProfilClientController::class, 'autoriser']);
    Route::get('/client/profile', [AuthController::class, 'profilClient']);
    Route::patch('/client/profile', [AuthController::class, 'modifierProfilClient']);
    Route::patch('/profile/partenaire', [AuthController::class, 'activerPartenaire']);
    Route::patch('/profile/client', [AuthController::class, 'activerClient']);
    Route::patch('/profile/role', [AuthController::class, 'changerEspace']);
    Route::put('/partenaires/{id}/abonnement', [ProfilPublicPartenaireController::class, 'abonner'])
        ->whereNumber('id');
    Route::delete('/partenaires/{id}/abonnement', [ProfilPublicPartenaireController::class, 'desabonner'])
        ->whereNumber('id');
    Route::get('/annonces/{annonceId}/abonnement', [AbonnementNotificationController::class, 'verifierObjet'])
        ->whereNumber('annonceId');
    Route::put('/annonces/{annonceId}/abonnement', [AbonnementNotificationController::class, 'abonnerObjet'])
        ->whereNumber('annonceId');
    Route::delete('/annonces/{annonceId}/abonnement', [AbonnementNotificationController::class, 'desabonnerObjet'])
        ->whereNumber('annonceId');

    Route::get('/client/dashboard', [DashboardController::class, 'index']);
    Route::get('/client/reservations/{id}/paiement', [PaiementReservationController::class, 'afficher'])->whereNumber('id');
    Route::post('/client/reservations/{id}/paiement', [PaiementReservationController::class, 'payer'])->whereNumber('id')->middleware('throttle:10,1');
    Route::post('/reservations', [ReservationController::class, 'creer'])->middleware('throttle:10,1');
    Route::patch('/reservations/{id}/annuler', [ReservationController::class, 'annuler'])->whereNumber('id');

    Route::prefix('partenaire')->group(function () {
        Route::get('/annonces', [AnnonceController::class, 'lister']);
        Route::post('/annonces', [AnnonceController::class, 'creer'])->middleware('throttle:20,1');
        Route::get('/annonces/{id}', [AnnonceController::class, 'afficherId'])->whereNumber('id');
        Route::patch('/annonces/{id}', [AnnonceController::class, 'modifier'])->whereNumber('id');
        Route::patch('/annonces/{id}/statut', [AnnonceController::class, 'changerStatut'])->whereNumber('id');
        //les demandes premium
        Route::get('/annonces/{id}/premium', [PremiumController::class, 'listerForfaitsPremium']);
        Route::post('/annonces/{id}/premium', [PremiumController::class, 'creerDemandePremium']);

        //afficher la demande payer
        Route::get('/demandes-premium/{id}/paiement', [PaiementPremiumController::class, 'afficher'])->whereNumber('id');
        Route::post('/demandes-premium/{id}/paiement', [PaiementPremiumController::class, 'payer'])->whereNumber('id');
         
        Route::prefix('demandes')->group(function () {
            Route::get('/', [DemandeController::class, 'listerDemandes']);
            Route::get('/historique', [DemandeController::class, 'historiqueDemandes']);
            Route::get('/{id}/verification', [DemandeController::class, 'verification2faStatut'])->whereNumber('id');
            Route::get('/{id}', [DemandeController::class, 'afficherDossier'])->whereNumber('id');
            Route::post('/{id}/envoyer-code', [DemandeController::class, 'envoyerCodeAcceptation']);
            Route::post('/{id}/verifier-code', [DemandeController::class, 'verifierCodeSession'])->whereNumber('id');
            Route::post('/{id}/accepter', [DemandeController::class, 'accepterDemande']);
            Route::patch('/{id}/refuser', [DemandeController::class, 'refuserDemande']);
            Route::post('/{id}/client/envoyer-code', [DemandeController::class, 'envoyerCodeFicheClient']);
            Route::post('/{id}/client/verifier-code', [DemandeController::class, 'verifierCodeFicheClient']);
            Route::post('/{id}/client/autoriser', [DemandeController::class, 'autoriserFicheClient'])->whereNumber('id');
            Route::get('/{id}/client', [DemandeController::class, 'afficherFicheClient']);
            Route::get('/{id}/client/historique', [DemandeController::class, 'historiqueLocationsClient']);
        });

        Route::prefix('profil')->group(function () {
            Route::get('/verification', [ProfilPartenaireController::class, 'verification2faStatut']);
            Route::post('/envoyer-code', [ProfilPartenaireController::class, 'envoyerCode'])->middleware('throttle:3,1');
            Route::post('/verifier-code', [ProfilPartenaireController::class, 'verifierCode'])->middleware('throttle:5,1');
            Route::post('/autoriser', [ProfilPartenaireController::class, 'autoriser']);
            Route::get('/', [ProfilPartenaireController::class, 'afficherProfil']);
        });

        Route::get('/tableau-bord/statistiques', [TableauBordPartenaireController::class, 'statistiques']);
        Route::get('/tableau-bord/activite', [TableauBordPartenaireController::class, 'activite']);

        Route::get('/versements', [VersementController::class, 'index']);//bilanc finacier
        Route::post('/versements', [VersementController::class, 'demander'])
            ->middleware('throttle:20,1');
        Route::get('/paiements-locations', [VersementController::class, 'paiementsLocations']);//afficher les paiment de location
    });
    //notification selon espace
    foreach (['notifications' => 'client', 'partenaire/notifications' => 'partenaire'] as $prefix => $espace) {
        Route::prefix($prefix)->group(function () use ($espace) {
            Route::get('/', [NotificationController::class, 'index'])->defaults('espace', $espace);
            Route::get('/count-non-lues', [NotificationController::class, 'compterNonLues'])->defaults('espace', $espace);
            Route::patch('/lire-toutes', [NotificationController::class, 'marquerToutesCommeLues'])->defaults('espace', $espace);
            Route::patch('/{id}/lire', [NotificationController::class, 'marquerCommeLue'])->whereNumber('id')->defaults('espace', $espace);
            Route::delete('/{id}', [NotificationController::class, 'supprimer'])->whereNumber('id')->defaults('espace', $espace);
        });
    }

    Route::prefix('reclamations')->group(function () {
        Route::get('/', [ReclamationController::class, 'index']);
        Route::post('/', [ReclamationController::class, 'store'])->middleware('throttle:10,1');
        Route::get('/reservations', [ReclamationController::class, 'reservationsReclamables']);
        Route::get('/{id}', [ReclamationController::class, 'show'])->whereNumber('id');
        Route::get('/{id}/piece-jointe', [ReclamationController::class, 'pieceJointe'])->whereNumber('id');
    });

    Route::prefix('admin')->group(function () {
        Route::get('/tableau-de-bord', [TableauBordAdminController::class, 'index']);
        Route::get('/reclamations', [ReclamationController::class, 'adminIndex']);
        Route::patch('/reclamations/{id}/decision', [ReclamationController::class, 'decider'])->whereNumber('id');
        Route::patch('/comptes/{id}/reactiver', [ReclamationController::class, 'reactiverCompte'])->whereNumber('id');
        Route::get('/reclamations/comptes', [ReclamationController::class, 'compteurs']);
        Route::prefix('premium/demandes')->group(function () {
            Route::get('/', [PremiumAdminController::class, 'listerDemandesPremium']);
            Route::get('/{id}', [PremiumAdminController::class, 'afficherDemandePremium']);
            Route::post('/{id}/accepter', [PremiumAdminController::class, 'accepterDemandePremium']);
            Route::post('/{id}/refuser', [PremiumAdminController::class, 'refuserDemandePremium']);
        });

        Route::get('/revenus/statistiques', [RevenusAdminController::class, 'statistiquesRevenus']);
        Route::get('/revenus/evolution', [RevenusAdminController::class, 'evolutionRevenus']);
        Route::get('/revenus/transactions', [RevenusAdminController::class, 'listerTransactions']);
        Route::patch('/versements/{id}', [VersementController::class, 'traiter'])->whereNumber('id');

    });
});
