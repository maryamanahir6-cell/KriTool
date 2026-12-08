<?php 
use App\Http\Controllers\AuthController;
use App\Http\Controllers\Partenaire\AnnonceController;
use App\Http\Controllers\RechercheController;
use App\Http\Controllers\Client\DashboardController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Partenaire\PremiumController;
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
//pour la recherche
Route::get('/recherche',            [RechercheController::class, 'rechercher']);
Route::get('/recherche/villes',     [RechercheController::class, 'villes']);
Route::get('/recherche/categories', [RechercheController::class, 'categories']);
// les routes prives
Route::middleware('auth:sanctum')->group(function(){
    Route::post('/deconnexion',[AuthController::class,'deconnexion']);
    Route::get('/profile',[AuthController::class ,'profile']);
     // Dashboard client
    Route::get('/client/dashboard', [DashboardController::class, 'index']);
    });
?>



