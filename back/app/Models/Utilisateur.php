<?php 
namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use laravel\Sanctum\HasApiTokens;

class Utilisateur extends Authenticatable
{

use HasApiTokens ;
protected $table='utilisateurs';
const UPDATED_AT=null;
protected $fillable=[
    'nom','prenom','surnom','email','mot_de_passe',
    'telephone','adresse','ville','role','double_auth_active',

];
protected $hidden =['mot_de_passe','double_auth_secret'];
protected $casts=['double_auth_active'=>'boolean'];
public function getAuthPassword(){
       return $this->mot_de_passe;
} 

}