<?php 
use App\Http\Controllers\AuthController;
use App\Http\Controllers\Partenaire\AnnonceController;
use App\Http\Controllers\RechercheController;
use App\Http\Controllers\Client\DashboardController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Partenaire\PremiumController;
use App\Http\Controllers\Partenaire\DemandeController;
use App\Http\Controllers\Partenaire\NotificationController;
use App\Http\Controllers\Partenaire\ProfilPartenaireController;
use App\Http\Controllers\ReclamationController;
use App\Http\Controllers\Client\ReservationController;
use App\Http\Controllers\Admin\PremiumAdminController;
use App\Http\Controllers\Partenaire\PaiementPremiumController;
use App\Http\Controllers\Admin\RevenusAdminController;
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
Route::post('/reservations', [ReservationController::class, 'creer'])->middleware(['auth:sanctum', 'throttle:10,1']);
// les routes prives
Route::middleware('auth:sanctum')->group(function(){
    Route::post('/deconnexion',[AuthController::class,'deconnexion']);
    Route::get('/profile',[AuthController::class ,'profile']);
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
//  Vérifier le code et accepter la demande
Route::post('/{id}/accepter', [DemandeController::class,'accepterDemande']);
//  Refuser une demande
Route::patch('/{id}/refuser', [ DemandeController::class,'refuserDemande']);
//  Envoyer le code pour consulter la fiche du client
 Route::post('/{id}/client/envoyer-code', [DemandeController::class,'envoyerCodeFicheClient']);
//  Vérifier le code de la fiche client
Route::post('/{id}/client/verifier-code', [ DemandeController::class,'verifierCodeFicheClient']);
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
// Envoyer le code par e-mail
Route::post('/envoyer-code', [ ProfilPartenaireController::class,'envoyerCode'])->middleware('throttle:3,1');
// Vérifier le code
Route::post('/verifier-code', [ ProfilPartenaireController::class,'verifierCode'])->middleware('throttle:5,1');
// Consulter le profil
Route::get('/', [ProfilPartenaireController::class,'afficherProfil']);});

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
});

use App\Http\Controllers\Partenaire\AnnonceController;
use App\Http\Controllers\RechercheController;
use App\Http\Controllers\Client\DashboardController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Partenaire\PremiumController;
use App\Http\Controllers\Partenaire\DemandeController;
use App\Http\Controllers\Partenaire\NotificationController;
use App\Http\Controllers\Partenaire\ProfilPartenaireController;
use App\Http\Controllers\ReclamationController;
use App\Http\Controllers\Client\ReservationController;
use App\Http\Controllers\Admin\PremiumAdminController;
use App\Http\Controllers\Partenaire\PaiementPremiumController;
use App\Http\Controllers\Admin\RevenusAdminController;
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
Route::post('/reservations', [ReservationController::class, 'creer'])->middleware(['auth:sanctum', 'throttle:10,1']);
Route::patch('/reservations/{id}/annuler', [ReservationController::class, 'annuler'])
    ->whereNumber('id')
    ->middleware('auth:sanctum');
// les routes prives
Route::middleware('auth:sanctum')->group(function(){
    Route::post('/deconnexion',[AuthController::class,'deconnexion']);
    Route::get('/profile',[AuthController::class ,'profile']);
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
//  Vérifier le code et accepter la demande
Route::post('/{id}/accepter', [DemandeController::class,'accepterDemande']);
//  Refuser une demande
Route::patch('/{id}/refuser', [ DemandeController::class,'refuserDemande']);
//  Envoyer le code pour consulter la fiche du client
 Route::post('/{id}/client/envoyer-code', [DemandeController::class,'envoyerCodeFicheClient']);
//  Vérifier le code de la fiche client
Route::post('/{id}/client/verifier-code', [ DemandeController::class,'verifierCodeFicheClient']);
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
// Envoyer le code par e-mail
Route::post('/envoyer-code', [ ProfilPartenaireController::class,'envoyerCode'])->middleware('throttle:3,1');
// Vérifier le code
Route::post('/verifier-code', [ ProfilPartenaireController::class,'verifierCode'])->middleware('throttle:5,1');
// Consulter le profil
Route::get('/', [ProfilPartenaireController::class,'afficherProfil']);});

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
});
?>






