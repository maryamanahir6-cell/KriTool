<?php

namespace App\Http\Controllers\Partenaire;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ActiverEspaceClientController extends Controller
{
    public function __invoke(Request $request)
    {
        $id = $request->user()->getAuthIdentifier();

        return DB::transaction(function () use ($id) {
            $compte = DB::table('utilisateurs')->where('id', $id)
                ->lockForUpdate()->first(['id', 'role', 'roles']);
            abort_unless($compte, 404);
            $roles = json_decode($compte->roles ?? '[]', true, 512, JSON_THROW_ON_ERROR) ?? [];
            abort_unless(is_array($roles), 409, 'Format des rôles invalide.');
            abort_unless($compte->role !== 'admin' && (
                $compte->role === 'partenaire' || in_array('partenaire', $roles, true)
            ), 403, 'Accès réservé aux partenaires.');

            $actifs = array_values(array_unique([...$roles, $compte->role, 'client']));
            if ($actifs !== $roles) {
                DB::table('utilisateurs')->where('id', $id)->update([
                    'roles' => json_encode($actifs, JSON_THROW_ON_ERROR),
                ]);
            }
            return response()->json(['id' => $compte->id, 'role' => $compte->role, 'roles' => $actifs]);
        }, 3);
    }
}
