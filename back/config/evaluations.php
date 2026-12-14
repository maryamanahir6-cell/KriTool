<?php

return [
    'client_vers_partenaire' => [
        'common' => [
            [
                'code' => 'conformite_annonce',
                'label' => 'L’objet correspondait-il à l’annonce ?',
                'options' => [
                    ['code' => 'oui', 'label' => 'Oui, tout à fait'],
                    ['code' => 'partiellement', 'label' => 'En partie'],
                    ['code' => 'non', 'label' => 'Non'],
                ],
            ],
            [
                'code' => 'etat_reception',
                'label' => 'Quel était son état à la réception ?',
                'options' => [
                    ['code' => 'tres_bon', 'label' => 'Très bon'],
                    ['code' => 'bon', 'label' => 'Bon'],
                    ['code' => 'use', 'label' => 'Usé'],
                    ['code' => 'endommage', 'label' => 'Endommagé'],
                ],
            ],
        ],
        'categories' => [
            'Perceuses et visseuses' => [
                [
                    'code' => 'performance_percage',
                    'label' => 'Perçage et vissage',
                    'options' => [
                        ['code' => 'fluide', 'label' => 'Fluide et efficace'],
                        ['code' => 'irregulier', 'label' => 'Un peu irrégulier'],
                        ['code' => 'impossible', 'label' => 'Difficile ou impossible'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'mandrin_reglages',
                    'label' => 'Mandrin et réglages',
                    'options' => [
                        ['code' => 'fonctionnels', 'label' => 'Tout fonctionnait'],
                        ['code' => 'difficulte', 'label' => 'Quelques difficultés'],
                        ['code' => 'defectueux', 'label' => 'Défectueux'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'alimentation',
                    'label' => 'Batterie ou câble',
                    'options' => [
                        ['code' => 'bon_etat', 'label' => 'En bon état'],
                        ['code' => 'faible', 'label' => 'Autonomie faible ou câble abîmé'],
                        ['code' => 'panne', 'label' => 'En panne'],
                        ['code' => 'non_applicable', 'label' => 'Non applicable'],
                    ],
                ],
            ],
            'Scies et découpe' => [
                [
                    'code' => 'qualite_coupe',
                    'label' => 'Qualité de coupe',
                    'options' => [
                        ['code' => 'nette', 'label' => 'Nette et régulière'],
                        ['code' => 'irreguliere', 'label' => 'Un peu irrégulière'],
                        ['code' => 'difficile', 'label' => 'Difficile ou impossible'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'etat_lame',
                    'label' => 'Lame ou disque',
                    'options' => [
                        ['code' => 'bon_etat', 'label' => 'En bon état'],
                        ['code' => 'use', 'label' => 'Usé'],
                        ['code' => 'endommage', 'label' => 'Endommagé'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'protection_securite',
                    'label' => 'Protection de sécurité',
                    'options' => [
                        ['code' => 'fonctionnelle', 'label' => 'Fonctionnelle'],
                        ['code' => 'difficulte', 'label' => 'Difficulté légère'],
                        ['code' => 'defectueuse', 'label' => 'Défectueuse'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
            ],
            'Ponçage et finition' => [
                [
                    'code' => 'qualite_poncage',
                    'label' => 'Résultat du ponçage',
                    'options' => [
                        ['code' => 'regulier', 'label' => 'Régulier'],
                        ['code' => 'acceptable', 'label' => 'Acceptable'],
                        ['code' => 'insuffisant', 'label' => 'Insuffisant'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'plateau_abrasif',
                    'label' => 'Plateau ou accessoire abrasif',
                    'options' => [
                        ['code' => 'bon_etat', 'label' => 'En bon état'],
                        ['code' => 'use', 'label' => 'Usé'],
                        ['code' => 'endommage', 'label' => 'Endommagé'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'aspiration_poussieres',
                    'label' => 'Aspiration des poussières',
                    'options' => [
                        ['code' => 'efficace', 'label' => 'Efficace'],
                        ['code' => 'partielle', 'label' => 'Partielle'],
                        ['code' => 'absente', 'label' => 'Absente ou défectueuse'],
                        ['code' => 'non_applicable', 'label' => 'Non applicable'],
                    ],
                ],
            ],
            'Peinture' => [
                [
                    'code' => 'application_peinture',
                    'label' => 'Qualité d’application',
                    'options' => [
                        ['code' => 'uniforme', 'label' => 'Uniforme'],
                        ['code' => 'acceptable', 'label' => 'Acceptable'],
                        ['code' => 'irreguliere', 'label' => 'Irrégulière'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'etat_applicateur',
                    'label' => 'État de l’applicateur',
                    'options' => [
                        ['code' => 'bon_etat', 'label' => 'En bon état'],
                        ['code' => 'use', 'label' => 'Usé'],
                        ['code' => 'endommage', 'label' => 'Endommagé'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'reglage_prise_main',
                    'label' => 'Réglages et prise en main',
                    'options' => [
                        ['code' => 'faciles', 'label' => 'Faciles'],
                        ['code' => 'acceptables', 'label' => 'Acceptables'],
                        ['code' => 'difficiles', 'label' => 'Difficiles'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
            ],
            'Échelles et échafaudages' => [
                [
                    'code' => 'stabilite',
                    'label' => 'Stabilité pendant l’utilisation',
                    'options' => [
                        ['code' => 'stable', 'label' => 'Stable'],
                        ['code' => 'legerement_instable', 'label' => 'Légèrement instable'],
                        ['code' => 'instable', 'label' => 'Instable'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'verrouillages',
                    'label' => 'Verrouillages et fixations',
                    'options' => [
                        ['code' => 'fonctionnels', 'label' => 'Fonctionnels'],
                        ['code' => 'difficulte', 'label' => 'Quelques difficultés'],
                        ['code' => 'defectueux', 'label' => 'Défectueux'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'marches_structure',
                    'label' => 'Marches et structure',
                    'options' => [
                        ['code' => 'intactes', 'label' => 'Intactes'],
                        ['code' => 'usees', 'label' => 'Usées'],
                        ['code' => 'endommagees', 'label' => 'Endommagées'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
            ],
            'Outils de mesure' => [
                [
                    'code' => 'precision_mesure',
                    'label' => 'Précision des mesures',
                    'options' => [
                        ['code' => 'precise', 'label' => 'Précise'],
                        ['code' => 'leger_ecart', 'label' => 'Léger écart'],
                        ['code' => 'imprecise', 'label' => 'Imprécise'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'lisibilite_affichage',
                    'label' => 'Lisibilité de l’affichage',
                    'options' => [
                        ['code' => 'claire', 'label' => 'Claire'],
                        ['code' => 'difficile', 'label' => 'Difficile à lire'],
                        ['code' => 'illisible', 'label' => 'Illisible'],
                        ['code' => 'non_applicable', 'label' => 'Non applicable'],
                    ],
                ],
                [
                    'code' => 'reglage_accessoires',
                    'label' => 'Réglages et accessoires',
                    'options' => [
                        ['code' => 'complets', 'label' => 'Complets et fonctionnels'],
                        ['code' => 'partiels', 'label' => 'Partiels'],
                        ['code' => 'defectueux', 'label' => 'Défectueux'],
                        ['code' => 'non_applicable', 'label' => 'Non applicable'],
                    ],
                ],
            ],
            'Outillage à main' => [
                [
                    'code' => 'prise_en_main',
                    'label' => 'Prise en main',
                    'options' => [
                        ['code' => 'facile', 'label' => 'Facile'],
                        ['code' => 'acceptable', 'label' => 'Acceptable'],
                        ['code' => 'difficile', 'label' => 'Difficile'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'partie_active',
                    'label' => 'État de la partie active',
                    'options' => [
                        ['code' => 'bon_etat', 'label' => 'En bon état'],
                        ['code' => 'usee', 'label' => 'Usée'],
                        ['code' => 'endommagee', 'label' => 'Endommagée'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'fonctionnement_outil',
                    'label' => 'Fonctionnement général',
                    'options' => [
                        ['code' => 'normal', 'label' => 'Normal'],
                        ['code' => 'difficile', 'label' => 'Avec difficulté'],
                        ['code' => 'inutilisable', 'label' => 'Inutilisable'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
            ],
            'Bricolage' => [
                [
                    'code' => 'facilite_utilisation',
                    'label' => 'Facilité d’utilisation',
                    'options' => [
                        ['code' => 'facile', 'label' => 'Facile à utiliser'],
                        ['code' => 'correcte', 'label' => 'Utilisation correcte'],
                        ['code' => 'difficile', 'label' => 'Difficile à utiliser'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'resultat_travail',
                    'label' => 'Résultat obtenu',
                    'options' => [
                        ['code' => 'tres_satisfaisant', 'label' => 'Très satisfaisant'],
                        ['code' => 'satisfaisant', 'label' => 'Satisfaisant'],
                        ['code' => 'insuffisant', 'label' => 'Insuffisant'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'accessoires_bricolage',
                    'label' => 'Accessoires et éléments fournis',
                    'options' => [
                        ['code' => 'complets', 'label' => 'Complets et en bon état'],
                        ['code' => 'incomplets', 'label' => 'Un élément manquait'],
                        ['code' => 'abimes', 'label' => 'Abîmés'],
                        ['code' => 'non_applicable', 'label' => 'Non applicable'],
                    ],
                ],
            ],
            'Jardinage' => [
                [
                    'code' => 'efficacite_jardinage',
                    'label' => 'Efficacité pour le travail de jardinage',
                    'options' => [
                        ['code' => 'tres_efficace', 'label' => 'Très efficace'],
                        ['code' => 'efficace', 'label' => 'Efficace'],
                        ['code' => 'peu_efficace', 'label' => 'Peu efficace'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'maniement_jardinage',
                    'label' => 'Maniement et confort d’utilisation',
                    'options' => [
                        ['code' => 'confortable', 'label' => 'Confortable'],
                        ['code' => 'correct', 'label' => 'Correct'],
                        ['code' => 'difficile', 'label' => 'Difficile'],
                        ['code' => 'non_teste', 'label' => 'Non testé'],
                    ],
                ],
                [
                    'code' => 'etat_accessoires_jardinage',
                    'label' => 'État des lames et accessoires',
                    'options' => [
                        ['code' => 'bon_etat', 'label' => 'En bon état'],
                        ['code' => 'uses', 'label' => 'Usés'],
                        ['code' => 'endommages', 'label' => 'Endommagés'],
                        ['code' => 'non_applicable', 'label' => 'Non applicable'],
                    ],
                ],
            ],
        ],
    ],
    'partenaire_vers_client' => [
        'common' => [
            [
                'code' => 'respect_horaires',
                'label' => 'Respect des horaires',
                'options' => [
                    ['code' => 'a_heure', 'label' => 'À l’heure'],
                    ['code' => 'retard_signale', 'label' => 'Léger retard signalé'],
                    ['code' => 'retard_non_signale', 'label' => 'Retard non signalé'],
                    ['code' => 'non_concerne', 'label' => 'Non concerné'],
                ],
            ],
            [
                'code' => 'communication',
                'label' => 'Communication',
                'options' => [
                    ['code' => 'claire', 'label' => 'Claire et réactive'],
                    ['code' => 'correcte', 'label' => 'Correcte'],
                    ['code' => 'difficile', 'label' => 'Difficile'],
                    ['code' => 'non_necessaire', 'label' => 'Pas d’échange nécessaire'],
                ],
            ],
            [
                'code' => 'respect_consignes',
                'label' => 'Respect des consignes de location',
                'options' => [
                    ['code' => 'toutes', 'label' => 'Toutes respectées'],
                    ['code' => 'partiellement', 'label' => 'Partiellement respectées'],
                    ['code' => 'non_respectees', 'label' => 'Non respectées'],
                    ['code' => 'non_concerne', 'label' => 'Non concerné'],
                ],
            ],
            [
                'code' => 'proprete_retour',
                'label' => 'Propreté au retour',
                'options' => [
                    ['code' => 'propre', 'label' => 'Propre'],
                    ['code' => 'nettoyage_leger', 'label' => 'Petit nettoyage nécessaire'],
                    ['code' => 'nettoyage_important', 'label' => 'Nettoyage important'],
                    ['code' => 'non_applicable', 'label' => 'Non applicable'],
                ],
            ],
        ],
    ],
];
