<?php

namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class Session2faPartenaire
{
    private function cle(Request $request): string
    {
        $user = $request->user();
        $token = $user->currentAccessToken();
        $tokenId = $token && method_exists($token, 'getKey') ? $token->getKey() : null;
        $identifiant = $tokenId ?: 'utilisateur_' . $user->id;

        return 'partenaire_2fa_session:' . $identifiant;
    }

    public function estVerifiee(Request $request): bool
    {
        $tokenId = $request->user()->currentAccessToken()?->id ?? null;
        $cle = $this->cle($request);
        $autreEspace = strtr($cle, ['client_2fa_session:' => 'partenaire_2fa_session:', 'partenaire_2fa_session:' => 'client_2fa_session:']);
        $cache = Cache::store('file');

        return $cache->has($cle) || $cache->has($autreEspace)
            || ($tokenId && $cache->has('connexion_2fa_session:' . $tokenId));
    }

    public function verifier(Request $request): void
    {
        Cache::store('file')->put(
            $this->cle($request),
            true,
            now()->addHours(24)
        );
    }

    public function reinitialiser(Request $request): void
    {
        Cache::store('file')->forget($this->cle($request));
    }
}
