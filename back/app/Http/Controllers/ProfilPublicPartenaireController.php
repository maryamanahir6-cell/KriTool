<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ProfilPublicPartenaireController extends Controller
{
    public function afficher(Request $request, int $id)
    {
        $partenaire = DB::table('utilisateurs')
            ->where('id', $id)
            ->where('role', 'partenaire')
            ->first(['id', 'nom', 'prenom', 'surnom', 'ville']);

        if (!$partenaire) {
            return response()->json([
                'message' => 'Partenaire introuvable.',
            ], 404);
        }

        $avis = DB::table('evaluations as e')
            ->join('utilisateurs as u', 'u.id', '=', 'e.auteur_id')
            ->where('e.cible_id', $partenaire->id)
            ->where('e.type_evaluation', 'client_vers_partenaire')
            ->where('e.visible', 1)
            ->whereNotNull('e.note_personne')
            ->whereNotNull('e.commentaire')
            ->where('e.commentaire', '<>', '')
            ->select([
                'u.surnom as auteur',
                'e.note_personne as note',
                'e.commentaire',
                'e.date_reponse as date_publication',
            ])
            ->orderByDesc('e.date_reponse')
            ->get()
            ->map(fn ($avis) => [
                'auteur' => $avis->auteur,
                'note' => (int) $avis->note,
                'commentaire' => $avis->commentaire,
                'date_publication' => $avis->date_publication,
            ]);

        $statistiques = DB::table('evaluations')
            ->where('cible_id', $partenaire->id)
            ->where('type_evaluation', 'client_vers_partenaire')
            ->where('visible', 1)
            ->whereNotNull('note_personne')
            ->selectRaw('AVG(note_personne) as moyenne, COUNT(*) as nombre')
            ->first();

        $client = Auth::guard('sanctum')->user();
        $abonne = $client && $client->hasActiveRole('client')
            ? DB::table('abonnements_notification')
                ->where('client_id', $client->id)
                ->where('partenaire_id', $partenaire->id)
                ->exists()
            : false;

        return response()->json([
            'profil' => [
                'id' => (int) $partenaire->id,
                'nom_affiche' => trim($partenaire->prenom . ' ' . $partenaire->nom),
                'surnom' => $partenaire->surnom,
                'ville' => $partenaire->ville,
            ],
            'evaluation' => [
                'note_moyenne' => $statistiques->moyenne !== null
                    ? round((float) $statistiques->moyenne, 2)
                    : null,
                'nombre_avis' => (int) $statistiques->nombre,
                'avis' => $avis,
            ],
            'abonne' => (bool) $abonne,
        ]);
    }

    public function abonner(Request $request, int $id)
    {
        $client = $request->user();
        abort_unless(
            $client->hasActiveRole('client'),
            403,
            'Cette action est réservée aux clients.'
        );

        $this->verifierPartenaire($id);

        DB::table('abonnements_notification')->updateOrInsert(
            [
                'client_id' => $client->id,
                'partenaire_id' => $id,
            ],
            [
                'categorie_id' => null,
                'ville' => null,
                'objet_id' => null,
            ]
        );

        return response()->json([
            'message' => 'Vous êtes abonné à ce partenaire.',
            'abonne' => true,
        ]);
    }

    public function desabonner(Request $request, int $id)
    {
        $client = $request->user();
        abort_unless(
            $client->hasActiveRole('client'),
            403,
            'Cette action est réservée aux clients.'
        );

        $this->verifierPartenaire($id);

        DB::table('abonnements_notification')
            ->where('client_id', $client->id)
            ->where('partenaire_id', $id)
            ->delete();

        return response()->json([
            'message' => 'Vous êtes désabonné de ce partenaire.',
            'abonne' => false,
        ]);
    }

    private function verifierPartenaire(int $id): void
    {
        abort_unless(
            DB::table('utilisateurs')
                ->where('id', $id)
                ->where('role', 'partenaire')
                ->exists(),
            404,
            'Partenaire introuvable.'
        );
    }
}
