<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, Notifiable;

    /**
     * La vraie table des utilisateurs du projet.
     */
    protected $table = 'utilisateurs';

    /**
     * La table n'a que created_at, pas updated_at.
     */
    const UPDATED_AT = null;

    /**
     * Colonnes modifiables en masse.
     *
     * @var list<string>
     */
    protected $fillable = [
        'nom',
        'prenom',
        'surnom',
        'email',
        'mot_de_passe',
        'telephone',
        'adresse',
        'ville',
        'role',
    ];

    /**
     * Colonnes cachées quand on renvoie l'utilisateur en JSON.
     *
     * @var list<string>
     */
    protected $hidden = [
        'mot_de_passe',
        'double_auth_secret',
    ];

    /**
     * Laravel cherche "password" par défaut : on lui indique la bonne colonne.
     */
    public function getAuthPassword()
    {
        return $this->mot_de_passe;
    }

    /**
     * Pas de colonne remember_token dans la table utilisateurs.
     */
    public function getRememberTokenName()
    {
        return '';
    }
}