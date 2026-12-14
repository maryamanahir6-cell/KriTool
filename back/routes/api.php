<?php
use App\Http\Controllers\AuthController;
use App\Http\Controllers\Partenaire\AnnonceController;
use App\Http\Controllers\EvaluationController;
use App\Http\Controllers\RechercheController;
use App\Http\Controllers\Client\DashboardController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Partenaire\PremiumController;
use App\Http\Controllers\Partenaire\DemandeController;
use App\Http\Controllers\Partenaire\NotificationController;
use App\Http\Controllers\Partenaire\ProfilPartenaireController;
use App\Http\Controllers\ProfilPublicPartenaireController;
use App\Http\Controllers\AbonnementNotificationController;
use App\Http\Controllers\ReclamationController;
use App\Http\Controllers\Client\ReservationController;
use App\Http\Controllers\Admin\PremiumAdminController;
use App\Http\Controllers\Partenaire\PaiementPremiumController;
use App\Http\Controllers\Admin\RevenusAdminController;
use App\Http\Controllers\Partenaire\TableauBordPartenaireController;
use App\Http\Controllers\Partenaire\VersementController;

Route::get('/evaluations/{token}', [EvaluationController::class, 'show'])
    ->where('token', '[a-f0-9]{32}');
Route::post('/evaluations/{token}', [EvaluationController::class, 'store'])
    ->where('token', '[a-f0-9]{32}')
    ->middleware('throttle:10,1');

Route::post('/inscription',[AuthController::class,'inscription'])->middleware('throttle:10,1');
Route::post('/connexion',[AuthController::class,'connexion'])->middleware('throttle:10,1');
Route::post('/2fa/verifier',[AuthController::class,'verifierCode'])->middleware('throttle:10,1');
Route::post('/2fa/renvoyer',[AuthController::class,'renvoyerCode'])->middleware('throttle:3,1');
Route::post('/mot-de-passe/envoyer-code',[AuthController::class,'envoyerCodeReset'])->middleware('throttle:3,1');
Route::post('/mot-de-passe/verifier-code',[AuthController::class,'verifierCodeReset'])->middleware('throttle:10,1');
Route::post('/mot-de-passe/reinitialiser',[AuthController::class,'reinitialiserMotDePasse'])->middleware('throttle:5,1');
Route::post('/mot-de-passe/renvoyer-code',[AuthController::class,'envoyerCodeReset'])->middleware('throttle:3,1');
//espce partenaire creation d'une annonce
Route::post('/partenaire/annonces',[AnnonceController::class,'creer'])->middleware(['auth:sanctum', 'throttle:20,1']);
//espce partanire
Route::middleware('auth:sanctum')->prefix('partenaire')->group(function () {
    Route::get('/annonces', [AnnonceController::class, 'lister']);
    Route::get('/annonces/{id}', [AnnonceController::class, 'afficherId'])->whereNumber('id');
    Route::patch('/annonces/{id}', [AnnonceController::class, 'modifier'])->whereNumber('id');
    Route::patch('/annonces/{id}/statut', [AnnonceController::class, 'changerStatut'])->whereNumber('id');

});
//pour les annoces premium
Route::middleware('auth:sanctum')
    ->prefix('partenaire')
    ->group(function () {Route::get('/annonces/{id}/premium',
            [PremiumController::class, 'listerForfaitsPremium']
        );
Route::post('/annonces/{id}/premium',[PremiumController::class, 'creerDemandePremium']
        );
    });
Route::middleware('auth:sanctum')
    ->prefix('partenaire/demandes-premium')
    ->group(function () {
        Route::get('/{id}/paiement', [PaiementPremiumController::class, 'afficher'])
            ->whereNumber('id');
        Route::post('/{id}/paiement', [PaiementPremiumController::class, 'confirmer'])
            ->whereNumber('id');
    });
//pour les demandes premium cote admin

Route::middleware('auth:sanctum')
    ->prefix('admin/premium/demandes')
    ->group(function () {
        Route::get('/', [PremiumAdminController::class, 'listerDemandesPremium']);
        Route::get('/{id}', [PremiumAdminController::class, 'afficherDemandePremium']);
        Route::post('/{id}/accepter', [PremiumAdminController::class, 'accepterDemandePremium']);
        Route::post('/{id}/refuser', [PremiumAdminController::class, 'refuserDemandePremium']);
    });
//pour la recherche
Route::get('/recherche',            [RechercheController::class, 'rechercher']);
Route::get('/recherche/villes',     [RechercheController::class, 'villes']);
Route::get('/recherche/categories', [RechercheController::class, 'categories']);
Route::get('/recherche/{id}/disponibilites', [RechercheController::class, 'disponibilites'])->whereNumber('id');
Route::get('/recherche/{id}',       [RechercheController::class, 'afficher'])->whereNumber('id');
Route::get('/partenaires/{id}/profil', [ProfilPublicPartenaireController::class, 'afficher'])->whereNumber('id');
Route::middleware('auth:sanctum')->group(function () {
    Route::put('/partenaires/{id}/abonnement', [ProfilPublicPartenaireController::class, 'abonner'])->whereNumber('id');
    Route::delete('/partenaires/{id}/abonnement', [ProfilPublicPartenaireController::class, 'desabonner'])->whereNumber('id');
    Route::get('/annonces/{id}/abonnement', [AbonnementNotificationController::class, 'verifierObjet'])->whereNumber('id');
    Route::put('/annonces/{id}/abonnement', [AbonnementNotificationController::class, 'abonnerObjet'])->whereNumber('id');
    Route::delete('/annonces/{id}/abonnement', [AbonnementNotificationController::class, 'desabonnerObjet'])->whereNumber('id');
});
Route::post('/reservations', [ReservationController::class, 'creer'])->middleware(['auth:sanctum', 'throttle:10,1']);
Route::patch('/reservations/{id}/annuler', [ReservationController::class, 'annuler'])
    ->whereNumber('id')
    ->middleware('auth:sanctum');
// les routes prives
Route::middleware('auth:sanctum')->group(function(){
    Route::post('/deconnexion',[AuthController::class,'deconnexion']);
    Route::get('/profile',[AuthController::class ,'profile']);
    Route::get('/client/profile',[AuthController::class ,'profilClient']);
    Route::patch('/client/profile',[AuthController::class ,'modifierProfilClient']);
    Route::patch('/profile/partenaire', [AuthController::class, 'activerPartenaire']);
    Route::patch('/profile/client', [AuthController::class, 'activerClient']);
    Route::patch('/profile/role', [AuthController::class, 'changerEspace']);
     // Dashboard client
    Route::get('/client/dashboard', [DashboardController::class, 'index']);
    });
//les demande de paretanie

Route::middleware('auth:sanctum')
    ->prefix('partenaire/demandes')
    ->group(function () {
 Route::get('/', [DemandeController::class,'listerDemandes']);
//  Afficher le détail d'une demande
Route::get('/{id}', [DemandeController::class,'afficherDossier']);
//  Envoyer le code 2FA pour accepter une demande
 Route::post('/{id}/envoyer-code', [ DemandeController::class,'envoyerCodeAcceptation']);
Route::get('/{id}/verification', [DemandeController::class, 'verification2faStatut'])->whereNumber('id');
//  Vérifier le code et accepter la demande
Route::post('/{id}/verifier-code', [DemandeController::class, 'verifierCodeSession'])->whereNumber('id');
Route::post('/{id}/accepter', [DemandeController::class,'accepterDemande']);
//  Refuser une demande
Route::patch('/{id}/refuser', [ DemandeController::class,'refuserDemande']);
//  Envoyer le code pour consulter la fiche du client
 Route::post('/{id}/client/envoyer-code', [DemandeController::class,'envoyerCodeFicheClient']);
//  Vérifier le code de la fiche client
Route::post('/{id}/client/verifier-code', [ DemandeController::class,'verifierCodeFicheClient']);
Route::post('/{id}/client/autoriser', [DemandeController::class, 'autoriserFicheClient'])->whereNumber('id');
//  Afficher la fiche du client
Route::get('/{id}/client', [DemandeController::class,'afficherFicheClient']);
//  Afficher l'historique des locations du client
Route::get('/{id}/client/historique', [DemandeController::class,'historiqueLocationsClient']);
Route::get('/historique', [DemandeController::class, 'historiqueDemandes']);});
// Notifications partenaire (l'ancien préfixe reste disponible).
Route::middleware('auth:sanctum')->group(function () {foreach (['notifications', 'partenaire/notifications'] as $prefix) {
Route::prefix($prefix)->group(function () {
Route::get('/', [NotificationController::class, 'index']);
Route::get('/count-non-lues', [NotificationController::class,'compterNonLues' ]);
Route::patch('/lire-toutes', [NotificationController::class,'marquerToutesCommeLues']);
Route::patch('/{id}/lire', [NotificationController::class,'marquerCommeLue']);
Route::delete('/{id}', [NotificationController::class,'supprimer']); });
        }
    });
//les api de profil partenaire
Route::middleware('auth:sanctum') ->prefix('partenaire/profil')->group(function () {
Route::get('/verification', [ProfilPartenaireController::class, 'verification2faStatut']);
// Envoyer le code par e-mail
Route::post('/envoyer-code', [ ProfilPartenaireController::class,'envoyerCode'])->middleware('throttle:3,1');
// Vérifier le code
Route::post('/verifier-code', [ ProfilPartenaireController::class,'verifierCode'])->middleware('throttle:5,1');
Route::post('/autoriser', [ProfilPartenaireController::class, 'autoriser']);
// Consulter le profil
Route::get('/', [ProfilPartenaireController::class,'afficherProfil']);});

Route::middleware('auth:sanctum')->prefix('partenaire')->group(function () {
    Route::get('/versements', [VersementController::class, 'index']);
    Route::post('/versements', [VersementController::class, 'demander'])->middleware('throttle:20,1');
    Route::get('/paiements-locations', [VersementController::class, 'paiementsLocations']);
});
//admin les revenus
Route::middleware('auth:sanctum')->prefix('admin/revenus')->group(function () {
Route::get('/statistiques',[RevenusAdminController::class, 'statistiquesRevenus']);
Route::get('/evolution',[RevenusAdminController::class, 'evolutionRevenus']);
Route::get('/transactions',[RevenusAdminController::class, 'listerTransactions']);

    });
Route::middleware('auth:sanctum')->group(function () {
    Route::prefix('reclamations')->group(function () {
        Route::get('/', [ReclamationController::class, 'index']);
        Route::post('/', [ReclamationController::class, 'store'])->middleware('throttle:10,1');
        Route::get('/reservations', [ReclamationController::class, 'reservationsReclamables']);
        Route::get('/{id}', [ReclamationController::class, 'show'])->whereNumber('id');
        Route::get('/{id}/piece-jointe', [ReclamationController::class, 'pieceJointe'])->whereNumber('id');
    });
    Route::get('/admin/reclamations/comptes', [ReclamationController::class, 'compteurs']);
    Route::get('/admin/reclamations', [ReclamationController::class, 'adminIndex']);
    Route::patch('/admin/reclamations/{id}/decision', [ReclamationController::class, 'decider'])->whereNumber('id');
    Route::patch('/admin/comptes/{id}/reactiver', [ReclamationController::class, 'reactiverCompte'])->whereNumber('id');
    Route::patch('/admin/versements/{id}', [VersementController::class, 'traiter'])->whereNumber('id');
});
//tableau de bort de partanaire
Route::middleware('auth:sanctum')->prefix('partenaire/tableau-bord')
    ->group(function () {
Route::get('/statistiques', [ TableauBordPartenaireController::class,
            'statistiques'
]);
Route::get('/activite', [ TableauBordPartenaireController::class,
            'activite'
        ]);
 });
