<?php

namespace App\Services;

class EvaluationCriteria
{
    public function for(string $type, string $category): array
    {
        $definition = config("evaluations.{$type}");

        if (! is_array($definition)) {
            abort(422, 'Type d’évaluation invalide.');
        }

        $criteria = $definition['common'] ?? [];

        if ($type === 'client_vers_partenaire') {
            $categoryCriteria = $definition['categories'][$category] ?? null;

            if (! is_array($categoryCriteria)) {
                abort(422, 'Aucun critère défini pour cette catégorie d’objet.');
            }

            $criteria = array_merge($criteria, $categoryCriteria);
        }

        return $criteria;
    }
}
