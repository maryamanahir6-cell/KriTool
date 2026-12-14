<?php 
namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class Utilisateur extends Authenticatable
{

use HasApiTokens ;
protected $table='utilisateurs';
const UPDATED_AT=null;
protected $fillable=[
    'nom','prenom','surnom','email','mot_de_passe',
    'telephone','adresse','ville','role','roles','double_auth_active',

];
protected $hidden =['mot_de_passe','double_auth_secret'];
protected $casts=['double_auth_active'=>'boolean','roles'=>'array'];

protected static function booted(): void
{
    static::creating(function (self $utilisateur) {
        if (empty($utilisateur->roles) && $utilisateur->role) {
            $utilisateur->roles = [$utilisateur->role];
        }
    });
}

public function workspaceRoles(): array
{
    $roles = $this->roles;
    if (!$roles && $this->role) {
        return [$this->role];
    }

    return array_values(array_unique($roles));
}

public function getAuthPassword(){
       return $this->mot_de_passe;
} 

public function hasActiveRole(string $role): bool
{
       if ($this->role === $role) {
              return true;
       }

       $roles = $this->roles ?? [];
       if (is_string($roles)) {
              $roles = json_decode($roles, true);
       }

       return is_array($roles) && in_array($role, $roles, true);
}

}