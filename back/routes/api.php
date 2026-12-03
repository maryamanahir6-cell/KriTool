<?php 
use App\Http\Controllers\AuthController;
use App\Http\Controllers\RechercheController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\CalendrierRetourController;
use Illuminate\Support\Facades\Route;
Route::post('/inscription',[AuthController::class,'inscription'])->middleware('throttle:10,1');
Route::post('/connexion',[AuthController::class,'connexion'])->middleware('throttle:10,1');
Route::post('/2fa/verifier',[AuthController::class,'verifierCode'])->middleware('throttle:10,1');
Route::post('/2fa/renvoyer',[AuthController::class,'renvoyerCode'])->middleware('throttle:3,1');
Route::post('/mot-de-passe/envoyer-code',[AuthController::class,'envoyerCodeReset'])->middleware('throttle:3,1');
Route::post('/mot-de-passe/verifier-code',[AuthController::class,'verifierCodeReset'])->middleware('throttle:10,1');
Route::post('/mot-de-passe/reinitialiser',[AuthController::class,'reinitialiserMotDePasse'])->middleware('throttle:5,1');
Route::post('/mot-de-passe/renvoyer-code',[AuthController::class,'envoyerCodeReset'])->middleware('throttle:3,1');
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
    Route::get('/client/calendrier-retours', [CalendrierRetourController::class, 'index']);
    Route::post('/client/notifications/read-all', [DashboardController::class, 'markAllNotificationsRead']);
    Route::patch('/client/notifications/{notification}/read', [DashboardController::class, 'markNotificationRead']);
    });
?>