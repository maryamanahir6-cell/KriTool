<?php 
use App\Http\Controllers\AuthController;
use Illuminate\Support\Facades\Route;
Route::post('/inscription',[AuthController::class,'inscription'])->middleware('throttle:10,1');
Route::post('/connexion',[AuthController::class,'connexion'])->middleware('throttle:10,1');
Route::post('/2fa/verifier',[AuthController::class,'verifierCode'])->middleware('throttle:10,1');
Route::post('/2fa/renvoyer',[AuthController::class,'renvoyerCode'])->middleware('throttle:3,1');
// les routes prives
Route::middleware('auth:sanctum')->group(function(){
    Route::post('/deconnexion',[AuthController::class,'deconnexion']);
    Route::get('/profile',[AuthController::class ,'profile']);
    });
?>