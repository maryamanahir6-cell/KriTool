<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class EvaluationController extends Controller
{
    public function afficher(string $token)
    {
        $evaluation = DB::table('evaluations as e')
            ->join('reservations as r', 'r.id', '=', 'e.reservation_id')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->where('e.token', $token)
            ->select(
                'e.id',
                'e.type_evaluation',
                'e.date_reponse',
                'r.statut',
                'o.nom as objet'
            )
            ->first();

        if (!$evaluation) {
            return response()->json(['message' => 'Lien invalide.'], 404);
        }

        if ($evaluation->statut !== 'terminee') {
            return response()->json(['message' => 'La réservation n’est pas terminée.'], 403);
        }

        if ($evaluation->date_reponse !== null) {
            return response()->json(['message' => 'Ce formulaire a déjà été envoyé.'], 409);
        }

        return response()->json([
            'evaluation' => [
                'type' => $evaluation->type_evaluation,
                'objet' => $evaluation->objet,
            ],
        ]);
    }

    public function enregistrer(Request $request, string $token)
    {
        $evaluation = DB::table('evaluations')
            ->where('token', $token)
            ->first();

        if (!$evaluation) {
            return response()->json(['message' => 'Lien invalide.'], 404);
        }

        if ($evaluation->date_reponse !== null) {
            return response()->json(['message' => 'Vous avez déjà répondu.'], 409);
        }

        $client = $evaluation->type_evaluation === 'client_vers_partenaire';

        $regles = [
            'note_personne' => 'required|integer|min:1|max:5',
            'commentaire' => 'required|string|max:1000',
            'commentaire_personne' => 'sometimes|required|string|max:1000',
        ];

        if ($client) {
            $regles['note_objet'] = 'required|integer|min:1|max:5';
            $regles['commentaire_objet'] = 'required|string|max:1000';
        }

        $data = $request->validate($regles);

        DB::transaction(function () use ($evaluation, $data) {
            DB::table('evaluations')
                ->where('id', $evaluation->id)
                ->whereNull('date_reponse')
                ->update([
                    'note_objet' => $data['note_objet'] ?? null,
                    'note_personne' => $data['note_personne'],
                    'commentaire_objet' => $data['commentaire_objet'] ?? null,
                    'commentaire_personne' => $data['commentaire_personne'] ?? $data['commentaire'],
                    'commentaire' => $data['commentaire_personne'] ?? $data['commentaire'],
                    'date_reponse' => now(),
                ]);

            $autres = DB::table('evaluations')
                ->where('reservation_id', $evaluation->reservation_id)
                ->whereNull('date_reponse')
                ->count();

            if ($autres === 0) {
                DB::table('evaluations')
                    ->where('reservation_id', $evaluation->reservation_id)
                    ->update(['visible' => 1]);
            }
        });

        return response()->json([
            'message' => 'Merci ! Votre évaluation a été enregistrée.',
        ]);
    }
}
