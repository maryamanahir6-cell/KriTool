<?php

namespace App\Http\Controllers;

use App\Services\EvaluationCriteria;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class EvaluationController extends Controller
{
    public function show(string $token, EvaluationCriteria $criteria)
    {
        $evaluation = $this->findEvaluation($token);
        abort_if(! $evaluation, 404, 'Formulaire d’évaluation introuvable.');
        abort_if($evaluation->statut_reservation !== 'terminee', 409, 'Cette location n’est pas encore terminée.');

        return response()->json([
            'evaluation' => [
                'state' => $evaluation->date_reponse === null ? 'open' : 'submitted',
                'type' => $evaluation->type_evaluation,
                'objet' => $evaluation->objet,
                'categorie' => $evaluation->categorie,
                'criteres' => $criteria->for($evaluation->type_evaluation, $evaluation->categorie),
            ],
        ]);
    }

    public function store(Request $request, string $token, EvaluationCriteria $criteria)
    {
        $evaluation = $this->findEvaluation($token);
        abort_if(! $evaluation, 404, 'Formulaire d’évaluation introuvable.');
        abort_if($evaluation->statut_reservation !== 'terminee', 409, 'Cette location n’est pas encore terminée.');
        abort_if($evaluation->date_reponse !== null, 409, 'Ce formulaire a déjà été envoyé.');

        $formCriteria = $criteria->for($evaluation->type_evaluation, $evaluation->categorie);
        $criterionCodes = array_column($formCriteria, 'code');
        $rules = [
            'reponses' => ['required', 'array:'.implode(',', $criterionCodes)],
        ];

        foreach ($formCriteria as $criterion) {
            $rules['reponses.'.$criterion['code']] = [
                'required',
                'string',
                Rule::in(array_column($criterion['options'], 'code')),
            ];
        }

        if ($evaluation->type_evaluation === 'client_vers_partenaire') {
            $rules['note_objet'] = ['required', 'integer', 'between:1,5'];
            $rules['commentaire_objet'] = ['required', 'string', 'max:2000'];
        } else {
            $rules['note_objet'] = ['nullable', 'integer', 'between:1,5'];
            $rules['commentaire_objet'] = ['nullable', 'string', 'max:2000'];
        }

        $rules['note_personne'] = ['required', 'integer', 'between:1,5'];
        $rules['commentaire_personne'] = ['required', 'string', 'max:2000'];
        $data = $request->validate($rules);

        DB::transaction(function () use ($evaluation, $formCriteria, $data) {
            $lockedEvaluation = DB::table('evaluations')
                ->where('id', $evaluation->id)
                ->lockForUpdate()
                ->first();

            if (! $lockedEvaluation || $lockedEvaluation->date_reponse !== null) {
                throw ValidationException::withMessages([
                    'evaluation' => ['Ce formulaire a déjà été envoyé.'],
                ]);
            }

            DB::table('evaluations')
                ->where('id', $evaluation->id)
                ->update([
                    'note_objet' => $data['note_objet'] ?? null,
                    'note_personne' => $data['note_personne'],
                    'commentaire_objet' => $data['commentaire_objet'] ?? null,
                    'commentaire_personne' => $data['commentaire_personne'],
                    'commentaire' => $data['commentaire_personne'],
                    'date_reponse' => now(),
                ]);

            foreach ($formCriteria as $criterion) {
                $selectedCode = $data['reponses'][$criterion['code']];
                $selectedOption = collect($criterion['options'])
                    ->firstWhere('code', $selectedCode);

                DB::table('reponses_evaluation')->insert([
                    'evaluation_id' => $evaluation->id,
                    'code_critere' => $criterion['code'],
                    'libelle_critere' => $criterion['label'],
                    'code_option' => $selectedCode,
                    'libelle_option' => $selectedOption['label'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            $remaining = DB::table('evaluations')
                ->where('reservation_id', $evaluation->reservation_id)
                ->whereNull('date_reponse')
                ->count();

            if ($remaining === 0) {
                DB::table('evaluations')
                    ->where('reservation_id', $evaluation->reservation_id)
                    ->update(['publication_prete' => true]);
            } elseif ($lockedEvaluation->date_demande <= now()->subDays(7)->toDateTimeString()) {
                DB::table('evaluations')
                    ->where('id', $evaluation->id)
                    ->update(['publication_prete' => true]);
            }
        });

        return response()->json([
            'message' => 'Merci, votre évaluation a bien été enregistrée.',
        ]);
    }

    private function findEvaluation(string $token): ?object
    {
        return DB::table('evaluations')
            ->join('reservations', 'reservations.id', '=', 'evaluations.reservation_id')
            ->join('annonces', 'annonces.id', '=', 'reservations.annonce_id')
            ->join('objets', 'objets.id', '=', 'annonces.objet_id')
            ->join('categories', 'categories.id', '=', 'objets.categorie_id')
            ->where('evaluations.token', $token)
            ->select(
                'evaluations.id',
                'evaluations.reservation_id',
                'evaluations.type_evaluation',
                'evaluations.date_demande',
                'evaluations.date_reponse',
                'reservations.statut as statut_reservation',
                'objets.nom as objet',
                'categories.nom as categorie',
            )
            ->first();
    }
}
