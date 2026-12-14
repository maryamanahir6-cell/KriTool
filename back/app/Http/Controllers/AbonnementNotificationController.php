<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AbonnementNotificationController extends Controller
{
    public function verifierObjet(Request $request, int $annonceId)
    {
        $client = $this->clientConnecte($request);
        $objetId = $this->objetDeAnnonce($annonceId);

        return response()->json([
            'abonne' => DB::table('abonnements_notification')
                ->where('client_id', $client->id)
                ->where('objet_id', $objetId)
                ->exists(),
        ]);
    }

    public function abonnerObjet(Request $request, int $annonceId)
    {
        $client = $this->clientConnecte($request);
        $objetId = $this->objetDeAnnonce($annonceId);

        DB::table('abonnements_notification')->updateOrInsert(
            [
                'client_id' => $client->id,
                'objet_id' => $objetId,
            ],
            [
                'categorie_id' => null,
                'ville' => null,
                'partenaire_id' => null,
            ]
        );

        return response()->json([
            'message' => 'Vous recevrez les notifications concernant cet objet.',
            'abonne' => true,
        ]);
    }

    public function desabonnerObjet(Request $request, int $annonceId)
    {
        $client = $this->clientConnecte($request);
        $objetId = $this->objetDeAnnonce($annonceId);

        DB::table('abonnements_notification')
            ->where('client_id', $client->id)
            ->where('objet_id', $objetId)
            ->delete();

        return response()->json([
            'message' => 'Vous ne recevrez plus les notifications concernant cet objet.',
            'abonne' => false,
        ]);
    }

    private function clientConnecte(Request $request): object
    {
        $client = $request->user();
        abort_if(
            !$client || !$client->hasActiveRole('client'),
            403,
            'Cette action est réservée aux clients.'
        );

        return $client;
    }

    private function objetDeAnnonce(int $annonceId): int
    {
        $objetId = DB::table('annonces')
            ->where('id', $annonceId)
            ->value('objet_id');

        abort_if(!$objetId, 404, 'Annonce introuvable.');

        return (int) $objetId;
    }
}
