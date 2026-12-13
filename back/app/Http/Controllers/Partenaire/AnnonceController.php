<?php

namespace App\Http\Controllers\Partenaire;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;

class AnnonceController extends Controller
{
    // =====================================================
    // 1. CREER UNE ANNONCE
    // =====================================================

    public function creer(Request $request)
    {
        $user = $request->user();

        if ($user->role !== 'partenaire') {
            return response()->json([
                'message' => 'Réservé aux partenaires.'
            ], 403);
        }

        if ($user->statut_compte === 'suspendu') {
            return response()->json([
                'message' => 'Votre compte est suspendu.'
            ], 403);
        }

        $d = $request->validate([
            // Objet
            'nom'          => 'required|string|max:120',
            'categorie_id' => 'required|integer|exists:categories,id',
            'description'  => 'nullable|string|max:5000',
            'marque'       => 'nullable|string|max:80',
            'modele'       => 'nullable|string|max:80',
            'etat'         => 'required|in:neuf,bon,use',
            'quantite'     => 'required|integer|min:1|max:999',
            'caution'      => 'required|numeric|min:0|max:99999999',
            'valeur'       => 'nullable|numeric|min:0|max:99999999',

            // Annonce
            'prix_par_jour' => 'required|numeric|gt:0|max:99999999',
            'ville' => 'required|string|max:80',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
            'date_dispo_debut' => 'required|date',
            'date_dispo_fin' => [
                'required',
                'date',
                'after_or_equal:date_dispo_debut',
                'after_or_equal:today'
            ],

            // Livraison
            'livraison_possible' => 'nullable|in:0,1,true,false',
            'frais_livraison' => 'nullable|numeric|min:0|max:99999999|required_if:livraison_possible,1',

            // Photos
            'photos' => 'required|array|min:1|max:8',
            'photos.*' => 'file|mimes:jpg,jpeg,png|max:5120',
        ], [
            'photos.min' => 'Vous devez ajouter au moins une photo.',
            'photos.max' => 'Vous pouvez ajouter 8 photos maximum.',
            'photos.*.mimes' => 'Les photos doivent être au format PNG ou JPG.',
            'photos.*.max' => 'Chaque photo doit faire 5 Mo maximum.',
        ]);

        $livraison = $request->boolean('livraison_possible');
        $fichiersEnregistresPHOTOS = [];

        try {
            [$objetId, $annonceId] = DB::transaction(function () use (
                $d,
                $request,
                $user,
                $livraison,
                &$fichiersEnregistresPHOTOS
            ) {

                // Création de l'objet
                $objetId = DB::table('objets')->insertGetId([
                    'partenaire_id' => $user->id,
                    'categorie_id' => $d['categorie_id'],
                    'nom' => $d['nom'],
                    'description' => $d['description'] ?? null,
                    'marque' => $d['marque'] ?? null,
                    'modele' => $d['modele'] ?? null,
                    'etat' => $d['etat'],
                    'quantite' => $d['quantite'],
                    'caution' => $d['caution'],
                    'valeur' => $d['valeur'] ?? null,
                    'archive' => 0,
                    'created_at' => now(),
                ]);

                // Création de l'annonce
                $annonceId = DB::table('annonces')->insertGetId([
                    'objet_id' => $objetId,
                    'prix_par_jour' => $d['prix_par_jour'],
                    'ville' => $d['ville'],
                    'latitude' => $d['latitude'] ?? null,
                    'longitude' => $d['longitude'] ?? null,
                    'date_dispo_debut' => $d['date_dispo_debut'],
                    'date_dispo_fin' => $d['date_dispo_fin'],
                    'livraison_possible' => $livraison ? 1 : 0,
                    'frais_livraison' => $livraison
                        ? ($d['frais_livraison'] ?? 0)
                        : 0,
                    'statut' => 'active',
                    'created_at' => now(),
                ]);
                $abonnes = DB::table('abonnements_notification')
                    ->where('partenaire_id', $user->id)
                    ->pluck('client_id');

                if ($abonnes->isNotEmpty()) {
                    $notifications = $abonnes->map(fn ($clientId) => [
                        'utilisateur_id' => $clientId,
                        'type' => 'annonce',
                        'annonce_id' => $annonceId,
                        'message' => "Nouvelle annonce de {$d['nom']} publiée par un partenaire que vous suivez.",
                        'lu' => 0,
                        'created_at' => now(),
                    ])->all();

                    DB::table('notifications')->insert($notifications);
                }

                // Enregistrement des photos
                foreach ($request->file('photos', []) as $ordre => $fichier) {
                    $chemin = $fichier->store(
                        "objets/{$objetId}",
                        'public'
                    );

                    $fichiersEnregistresPHOTOS[] = $chemin;
                    DB::table('photos_objets')->insert([
                        'objet_id' => $objetId,
                        'chemin' => $chemin,
                        'ordre' => $ordre,
                        'created_at' => now(),
                    ]);
                }

                // Première photo = couverture
                if (!empty($fichiersEnregistresPHOTOS)) {
                    DB::table('objets')
                        ->where('id', $objetId)
                        ->update([
                            'photo' => $fichiersEnregistresPHOTOS[0]
                        ]);
                }

                return [$objetId, $annonceId];
            });

        } catch (\Throwable $e) {

            foreach ($fichiersEnregistresPHOTOS as $chemin) {
                Storage::disk('public')->delete($chemin);
            }

            Log::error('Erreur création annonce partenaire', [
                'exception' => get_class($e),
                'message' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'user_id' => optional($user)->id,
                'trace' => $e->getTraceAsString(),
            ]);

            throw $e;
        }

        return response()->json([
            'message' => 'Annonce publiée.',
            'annonce' => [
                'annonce_id' => $annonceId,
                'objet_id' => $objetId,
                'nom' => $d['nom'],
                'prix_par_jour' => (float) $d['prix_par_jour'],
                'ville' => $d['ville'],
                'statut' => 'active',
                'photos' => array_map(
                    fn ($c) => '/storage/' . ltrim($c, '/'),
                    $fichiersEnregistresPHOTOS
                ),
            ],
        ], 201);
    }


    // =====================================================
    // 2. VERIFIER LE PARTENAIRE CONNECTE
    // =====================================================

    private function partenaireConnecte(Request $request)
    {
        $user = $request->user();

        abort_if(
            !$user || $user->role !== 'partenaire',
            403,
            'Réservé aux partenaires.'
        );

        abort_if(
            $user->statut_compte === 'suspendu',
            403,
            'Votre compte est suspendu.'
        );

        return $user;
    }


    // =====================================================
    // 3. REQUETE POUR RECUPERER LES ANNONCES
    // =====================================================

    private function requeteAnnonces()
    {
        return DB::table('annonces as a')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('categories as c', 'c.id', '=', 'o.categorie_id')
            ->select([
                'a.id as annonce_id',
                'o.id as objet_id',
                'o.partenaire_id',
                'o.nom',
                'o.description',
                'o.marque',
                'o.modele',
                'o.etat',
                'o.quantite',
                'o.caution',
                'o.valeur',
                'o.photo',
                'c.id as categorie_id',
                'c.nom as categorie',
                'a.prix_par_jour',
                'a.ville',
                'a.latitude',
                'a.longitude',
                'a.date_dispo_debut',
                'a.date_dispo_fin',
                'a.livraison_possible',
                'a.frais_livraison',
                'a.statut',
            ]);
    }


    // =====================================================
    // 4. FORMATER UNE ANNONCE POUR REACT
    // =====================================================

    private function formaterAnnonce(object $a): array
    {
        return [
            'annonce_id' => (int) $a->annonce_id,
            'objet_id' => (int) $a->objet_id,
            'nom' => $a->nom,
            'description' => $a->description,
            'marque' => $a->marque,
            'modele' => $a->modele,
            'etat' => $a->etat,
            'quantite' => (int) $a->quantite,
            'caution' => (float) $a->caution,
            'valeur' => $a->valeur !== null
                ? (float) $a->valeur
                : null,
            'categorie_id' => (int) $a->categorie_id,
            'categorie' => $a->categorie,
            'ville' => $a->ville,
            'latitude' => $a->latitude !== null
                ? (float) $a->latitude
                : null,
            'longitude' => $a->longitude !== null
                ? (float) $a->longitude
                : null,
            'prix_par_jour' => (float) $a->prix_par_jour,
            'frais_livraison' => (float) $a->frais_livraison,
            'livraison_possible' => (bool) $a->livraison_possible,
            'date_dispo_debut' => substr(
                (string) $a->date_dispo_debut,
                0,
                10
            ),
            'date_dispo_fin' => substr(
                (string) $a->date_dispo_fin,
                0,
                10
            ),
            'photo_url' => $a->photo
                ? '/storage/' . ltrim($a->photo, '/')
                : null,
            'statut' => $a->statut,
        ];
    }


    // =====================================================
    // 5. RECUPERER LES PHOTOS D'UN OBJET
    // =====================================================

    private function photosObjet(int $objetId): array
    {
        return DB::table('photos_objets')
            ->where('objet_id', $objetId)
            ->orderBy('ordre')
            ->get(['id', 'chemin'])
            ->map(function ($photo) {
                return [
                    'id' => (int) $photo->id,
                    'url' => '/storage/' . ltrim($photo->chemin, '/'),
                ];
            })
            ->values()
            ->all();
    }


    // =====================================================
    // 6. VERIFIER QUE L'ANNONCE APPARTIENT AU PARTENAIRE
    // =====================================================

    private function annonceDuPartenaire(
        int $id,
        int $partenaireId
    ): object {

        $annonce = $this->requeteAnnonces()
            ->where('a.id', $id)
            ->first();

        abort_if(!$annonce, 404, 'Annonce introuvable.');

        abort_if(
            (int) $annonce->partenaire_id !== $partenaireId,
            403,
            'Cette annonce ne vous appartient pas.'
        );

        return $annonce;
    }


    // =====================================================
    // 7. LISTER LES ANNONCES DU PARTENAIRE
    // =====================================================

    public function lister(Request $request)
    {
        $user = $this->partenaireConnecte($request);

        $query = $this->requeteAnnonces()
            ->where('o.partenaire_id', $user->id);

        if ($request->filled('statut')) {
            $query->where('a.statut', $request->statut);
        }

        $annonces = $query
            ->orderByDesc('a.created_at')
            ->orderByDesc('a.id')
            ->get()
            ->map(fn ($a) => $this->formaterAnnonce($a));

        return response()->json([
            'data' => $annonces
        ]);
    }


    // =====================================================
    // 8. AFFICHER UNE ANNONCE AVEC SA GALERIE
    // =====================================================

    public function afficherId(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $annonce = $this->annonceDuPartenaire(
            $id,
            $user->id
        );

        $data = $this->formaterAnnonce($annonce);

        // Retourner les IDs et les URLs des photos
        $data['photos'] = $this->photosObjet(
            $annonce->objet_id
        );

        return response()->json([
            'data' => $data
        ]);
    }


    // =====================================================
    // 9. MODIFIER UNE ANNONCE ET SA GALERIE
    // =====================================================

    public function modifier(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $annonce = $this->annonceDuPartenaire(
            $id,
            $user->id
        );

        // Validation des champs de l'annonce
        $d = $request->validate([

            // Objet
            'nom' => 'sometimes|required|string|max:120',
            'categorie_id' => 'sometimes|required|integer|exists:categories,id',
            'description' => 'sometimes|nullable|string|max:5000',
            'marque' => 'sometimes|nullable|string|max:80',
            'modele' => 'sometimes|nullable|string|max:80',
            'etat' => 'sometimes|required|in:neuf,bon,use',
            'quantite' => 'sometimes|required|integer|min:1|max:999',
            'caution' => 'sometimes|required|numeric|min:0|max:99999999',
            'valeur' => 'sometimes|nullable|numeric|min:0|max:99999999',

            // Annonce
            'prix_par_jour' => 'sometimes|required|numeric|gt:0|max:99999999',
            'ville' => 'sometimes|required|string|max:80',
            'latitude' => 'sometimes|nullable|numeric|between:-90,90',
            'longitude' => 'sometimes|nullable|numeric|between:-180,180',
            'date_dispo_debut' => 'sometimes|required|date',
            'date_dispo_fin' => 'sometimes|required|date',
            'livraison_possible' => 'sometimes|required|boolean',
            'frais_livraison' => 'sometimes|nullable|numeric|min:0|max:99999999',

            // Nouvelles photos
            'photos' => 'sometimes|array|max:8',
            'photos.*' => 'file|mimes:jpg,jpeg,png|max:5120',

            // IDs des photos à supprimer
            'photos_a_supprimer' => 'sometimes|array',
            'photos_a_supprimer.*' => 'integer|min:1|distinct',

        ], [
            'photos.max' => 'Vous pouvez ajouter 8 photos maximum.',
            'photos.*.mimes' => 'Les photos doivent être au format PNG ou JPG.',
            'photos.*.max' => 'Chaque photo doit faire 5 Mo maximum.',
        ]);

        // Vérifier les dates
        $debut = $d['date_dispo_debut']
            ?? $annonce->date_dispo_debut;

        $fin = $d['date_dispo_fin']
            ?? $annonce->date_dispo_fin;

        if (
            substr((string) $fin, 0, 10)
            < substr((string) $debut, 0, 10)
        ) {
            throw ValidationException::withMessages([
                'date_dispo_fin' => [
                    'La date de fin doit être après la date de début.'
                ],
            ]);
        }

        // Vérifier la livraison
        $livraison = array_key_exists('livraison_possible', $d)
            ? (bool) $d['livraison_possible']
            : (bool) $annonce->livraison_possible;

        if (!$livraison) {
            $d['frais_livraison'] = 0;
        }

        // Champs à modifier
        $champsObjet = [
            'nom',
            'categorie_id',
            'description',
            'marque',
            'modele',
            'etat',
            'quantite',
            'caution',
            'valeur'
        ];

        $champsAnnonce = [
            'prix_par_jour',
            'ville',
            'latitude',
            'longitude',
            'date_dispo_debut',
            'date_dispo_fin',
            'frais_livraison'
        ];

        $libellesChamps = [
            'prix_par_jour' => 'prix journalier',
            'caution' => 'caution',
            'frais_livraison' => 'frais de livraison',
        ];
        $changementsNotifies = [];

        foreach ($libellesChamps as $champ => $libelle) {
            if (!array_key_exists($champ, $d)) {
                continue;
            }

            $ancienneValeur = $annonce->{$champ};
            $nouvelleValeur = $d[$champ];

            if ($ancienneValeur === null || $nouvelleValeur === null) {
                $identiques = $ancienneValeur === $nouvelleValeur;
            } elseif (is_numeric($ancienneValeur) && is_numeric($nouvelleValeur)) {
                $identiques = (float) $ancienneValeur === (float) $nouvelleValeur;
            } else {
                $identiques = (string) $ancienneValeur === (string) $nouvelleValeur;
            }

            if (!$identiques) {
                $changementsNotifies[] = $libelle;
            }
        }

        $changementsNotifies = array_values(array_unique($changementsNotifies));

        $messageModification = $changementsNotifies
            ? 'L’annonce "' . $annonce->nom . '" a été mise à jour : '
                . implode(' ; ', $changementsNotifies) . '.'
            : null;

        // Gestion de la galerie
        $idsASupprimer = array_map(
            'intval',
            $d['photos_a_supprimer'] ?? []
        );

        $nouvellesPhotos = $request->file('photos', []) ?? [];

        $galerieModifiee =
            $request->has('photos_a_supprimer')
            || $request->hasFile('photos');

        $fichiersEnregistres = [];
        $anciensCheminsASupprimer = [];

        try {

            // Stocker les nouvelles photos
            foreach ($nouvellesPhotos as $fichier) {
                $chemin = $fichier->store(
                    "objets/{$annonce->objet_id}",
                    'public'
                );

                if (!$chemin) {
                    throw new \RuntimeException(
                        'Impossible d’enregistrer une photo.'
                    );
                }

                $fichiersEnregistres[] = $chemin;
            }

            DB::transaction(function () use (
                $d,
                $annonce,
                $champsObjet,
                $champsAnnonce,
                $livraison,
                $galerieModifiee,
                $idsASupprimer,
                $fichiersEnregistres,
                $messageModification,
                &$anciensCheminsASupprimer
            ) {

                // Modifier les informations de l'objet
                $objet = array_intersect_key(
                    $d,
                    array_flip($champsObjet)
                );

                // Modifier les informations de l'annonce
                $ann = array_intersect_key(
                    $d,
                    array_flip($champsAnnonce)
                );

                if (array_key_exists('livraison_possible', $d)) {
                    $ann['livraison_possible'] = $livraison ? 1 : 0;
                }

                if (!empty($objet)) {
                    DB::table('objets')
                        ->where('id', $annonce->objet_id)
                        ->update($objet);
                }

                if (!empty($ann)) {
                    DB::table('annonces')
                        ->where('id', $annonce->annonce_id)
                        ->update($ann);
                }

                if ($messageModification !== null) {
                    $this->notifierAbonnesObjet(
                        (int) $annonce->objet_id,
                        (int) $annonce->annonce_id,
                        $messageModification
                    );
                }

                // Si la galerie n'a pas été modifiée, on s'arrête ici
                if (!$galerieModifiee) {
                    return;
                }

                // Récupérer et verrouiller les photos existantes
                $photosExistantes = DB::table('photos_objets')
                    ->where('objet_id', $annonce->objet_id)
                    ->orderBy('ordre')
                    ->lockForUpdate()
                    ->get();

                // Vérifier que les photos à supprimer appartiennent
                // bien à cet objet
                if (!empty($idsASupprimer)) {

                    $photosAutorisees = $photosExistantes
                        ->whereIn('id', $idsASupprimer);

                    if ($photosAutorisees->count() !== count($idsASupprimer)) {
                        throw ValidationException::withMessages([
                            'photos_a_supprimer' => [
                                'Certaines photos ne correspondent pas à cette annonce.'
                            ],
                        ]);
                    }

                    $anciensCheminsASupprimer = $photosAutorisees
                        ->pluck('chemin')
                        ->all();
                }

                // Calculer le nombre final de photos
                $nombreFinal =
                    $photosExistantes->count()
                    - count($idsASupprimer)
                    + count($fichiersEnregistres);

                if ($nombreFinal < 1 || $nombreFinal > 8) {
                    throw ValidationException::withMessages([
                        'photos' => [
                            'Une annonce doit contenir entre 1 et 8 photos.'
                        ],
                    ]);
                }

                // Supprimer les anciennes photos de la base
                if (!empty($idsASupprimer)) {
                    DB::table('photos_objets')
                        ->where('objet_id', $annonce->objet_id)
                        ->whereIn('id', $idsASupprimer)
                        ->delete();
                }

                // Ajouter les nouvelles photos
                $ordre = (int) (
                    DB::table('photos_objets')
                        ->where('objet_id', $annonce->objet_id)
                        ->max('ordre') ?? -1
                ) + 1;

                foreach ($fichiersEnregistres as $chemin) {
                    DB::table('photos_objets')->insert([
                        'objet_id' => $annonce->objet_id,
                        'chemin' => $chemin,
                        'ordre' => $ordre++,
                        'created_at' => now(),
                    ]);
                }

                // Réorganiser les positions de la galerie
                $photosFinales = DB::table('photos_objets')
                    ->where('objet_id', $annonce->objet_id)
                    ->orderBy('ordre')
                    ->orderBy('id')
                    ->get();

                foreach ($photosFinales as $position => $photo) {
                    DB::table('photos_objets')
                        ->where('id', $photo->id)
                        ->update([
                            'ordre' => $position
                        ]);
                }

                // Mettre à jour la photo de couverture
                $premierePhoto = $photosFinales->first();

                DB::table('objets')
                    ->where('id', $annonce->objet_id)
                    ->update([
                        'photo' => $premierePhoto
                            ? $premierePhoto->chemin
                            : null
                    ]);
            });

        } catch (\Throwable $e) {

            // Supprimer les nouveaux fichiers si la transaction échoue
            foreach ($fichiersEnregistres as $chemin) {
                Storage::disk('public')->delete($chemin);
            }

            Log::error('Erreur modification annonce partenaire', [
                'exception' => get_class($e),
                'message' => $e->getMessage(),
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'user_id' => $user->id,
                'annonce_id' => $id,
                'trace' => $e->getTraceAsString(),
            ]);

            throw $e;
        }

        // Supprimer physiquement les anciennes photos
        // uniquement après la réussite de la transaction
        foreach ($anciensCheminsASupprimer as $chemin) {
            Storage::disk('public')->delete($chemin);
        }

        // Récupérer l'annonce mise à jour
        $maj = $this->requeteAnnonces()
            ->where('a.id', $id)
            ->first();

        $data = $this->formaterAnnonce($maj);

        // Retourner la galerie mise à jour
        $data['photos'] = $this->photosObjet(
            $maj->objet_id
        );

        return response()->json([
            'message' => 'Annonce modifiée.',
            'data' => $data,
        ]);
    }

    private function notifierAbonnesObjet(
        int $objetId,
        int $annonceId,
        string $message
    ): void {
        $clients = DB::table('abonnements_notification')
            ->where('objet_id', $objetId)
            ->pluck('client_id');

        if ($clients->isEmpty()) {
            return;
        }

        DB::table('notifications')->insert(
            $clients->map(fn ($clientId) => [
                'utilisateur_id' => $clientId,
                'type' => 'annonce',
                'annonce_id' => $annonceId,
                'message' => $message,
                'lu' => 0,
                'created_at' => now(),
            ])->all()
        );
    }

    // =====================================================
    // 10. CHANGER LE STATUT D'UNE ANNONCE
    // =====================================================

    public function changerStatut(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $this->annonceDuPartenaire($id, $user->id);

        $d = $request->validate([
            'statut' => 'required|in:active,archivee',
        ]);

        DB::table('annonces')
            ->where('id', $id)
            ->update([
                'statut' => $d['statut']
            ]);

        $maj = $this->requeteAnnonces()
            ->where('a.id', $id)
            ->first();

        return response()->json([
            'message' => $d['statut'] === 'archivee'
                ? 'Annonce archivée.'
                : 'Annonce réactivée.',
            'data' => $this->formaterAnnonce($maj),
        ]);
    }
}
