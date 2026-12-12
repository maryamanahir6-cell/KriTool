<?php
namespace App\Http\Controllers\Partenaire;
use Illuminate\Validation\ValidationException;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;

class AnnonceController extends Controller
{

public function creer(Request $request){

//recupre user actuallement connecte
   $user = $request->user();
//verifier que c'ets le partenaire 
if ($user->role !== 'partenaire') {
    return response()->json([
        'message' => 'Réservé aux partenaires.'
    ], 403);
}
//verif si le compte est suspendu hadi a traiter apres
if ($user->statut_compte === 'suspendu') {
    return response()->json([
        'message' => 'Votre compte est suspendu.'
    ], 403);
}
$d=$request->validate(['nom'          => 'required|string|max:120',
'categorie_id' => 'required|integer|exists:categories,id',
'description'  => 'nullable|string|max:5000',
'marque'       => 'nullable|string|max:80',
'modele'       => 'nullable|string|max:80',
'etat'         => 'required|in:neuf,bon,use',
'quantite'     => 'required|integer|min:1|max:999',
'caution'      => 'required|numeric|min:0|max:99999999',
'valeur'       => 'nullable|numeric|min:0|max:99999999',//prix estime de l'objet : reference et plafond en cas de            perte, vol ou litige (objet_non_rendu, objet_endommage)
//les info de annonce
'prix_par_jour' => 'required|numeric|gt:0|max:99999999',
'ville' => 'required|string|max:80',
'latitude' => 'nullable|numeric|between:-90,90',
'longitude' => 'nullable|numeric|between:-180,180',
'date_dispo_debut' => 'required|date',
'date_dispo_fin' => 'required|date|after_or_equal:date_dispo_debut|
after_or_equal:today',
//livraison 
'livraison_possible' => 'nullable|in:0,1,true,false',
'frais_livraison' => 'nullable|numeric|min:0|max:99999999|required_if:livraison_possible,1
,true',
//photo
'photos' => 'required|array|max:8',
'photos.*' => 'file|mimes:jpg,jpeg,png|max:5120',],
['photos.max' => 'Vous pouvez ajouter 8 photos maximum.',
    'photos.*.mimes' => 'Les photos doivent être au format PNG ou JPG.',
    'photos.*.max' => 'Chaque photo doit faire 5 Mo maximum.',]);//5M 

//pour la livraison a traiter apres
$livraison = $request->boolean('livraison_possible');
$fichiersEnregistresPHOTOS = []; 
//transaction pour creer objets et annoces
try {
    [$objetId, $annonceId] = DB::transaction(function () use (
        $d, $request, $user, $livraison, &$fichiersEnregistresPHOTOS)
     {$objetId = DB::table('objets')->insertGetId([
                    'partenaire_id' => $user->id,
                    'categorie_id'  => $d['categorie_id'],
                    'nom'           => $d['nom'],
                    'description'   => $d['description'] ?? null,
                    'marque'        => $d['marque'] ?? null,
                    'modele'        => $d['modele'] ?? null,
                    'etat'          => $d['etat'],
                    'quantite'      => $d['quantite'],
                    'caution'       => $d['caution'],
                    'valeur'        => $d['valeur'] ?? null,
                    'archive'       => 0,
                    'created_at'    => now(),
                ]);
        //insert annonce 
         $annonceId = DB::table('annonces')->insertGetId([
                    'objet_id'           => $objetId,
                    'prix_par_jour'      => $d['prix_par_jour'],
                    'ville'              => $d['ville'],
                    'latitude'           => $d['latitude'] ?? null,
                    'longitude'          => $d['longitude'] ?? null,
                    'date_dispo_debut'   => $d['date_dispo_debut'],
                    'date_dispo_fin'     => $d['date_dispo_fin'],
                    'livraison_possible' => $livraison ? 1 : 0,
                    'frais_livraison'    => $livraison ? ($d['frais_livraison'] ?? 0) : 0,
                    'statut'             => 'active',
                    'created_at'         => now(),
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
                  foreach (($request->file('photos') ?? []) as $ordre => $fichier) {
                    $chemin = $fichier->store("objets/{$objetId}", 'public');
                    $fichiersEnregistresPHOTOS [] = $chemin;
                    DB::table('photos_objets')->insert([
                        'objet_id'   => $objetId,
                        'chemin'     => $chemin,
                        'ordre'      => $ordre,
                        'created_at' => now(),
                    ]);
                }
                if($fichiersEnregistresPHOTOS ){
                     DB::table('objets')->where('id', $objetId)->update(['photo' => $fichiersEnregistresPHOTOS[0]]);
                }
                
                  return [$objetId, $annonceId];
                });
          }catch (\Throwable $e) {
           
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
//la reponse en json
   return response()->json([
            'message' => 'Annonce publiée.',
            'annonce' => [
                'annonce_id'    => $annonceId,
                'objet_id'      => $objetId,
                'nom'           => $d['nom'],
                'prix_par_jour' => (float) $d['prix_par_jour'],
                'ville'         => $d['ville'],
                'statut'        => 'active',
                'photos'        => array_map(fn ($c) => '/storage/' . ltrim($c, '/'), $fichiersEnregistresPHOTOS),
            ],
        ], 201);

}
//lister les annoces d'un partenaires 
/*verifiant tout d'abord que c'est parteniare
et que son compte n'est pas suspendu**/
private function partenaireConnecte(Request $request)
{
    $user = $request->user();

    abort_if($user->role !== 'partenaire', 403, 'Réservé aux partenaires.');
    abort_if($user->statut_compte === 'suspendu', 403, 'Votre compte est suspendu.');

    return $user;
}
//construire la requet sql pour recupere le annoces+objets+categories
 private function requeteAnnonces()
    {
        return DB::table('annonces as a')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('categories as c', 'c.id', '=', 'o.categorie_id')
            ->select([
                'a.id as annonce_id',
                'o.id as objet_id',
                'o.partenaire_id',
                'o.nom', 'o.description', 'o.marque', 'o.modele', 'o.etat',
                'o.quantite', 'o.caution', 'o.valeur', 'o.photo',
                'c.id as categorie_id', 'c.nom as categorie',
                'a.prix_par_jour', 'a.ville', 'a.latitude', 'a.longitude',
                'a.date_dispo_debut', 'a.date_dispo_fin',
                'a.livraison_possible', 'a.frais_livraison', 'a.statut',
            ]);
    }
//transforme les donnes recuperer de la base de donnes en json pour react
 private function formaterAnnonce(object $a): array
    {
        return [
            'annonce_id'         => (int) $a->annonce_id,
            'objet_id'           => (int) $a->objet_id,
            'nom'                => $a->nom,
            'description'        => $a->description,
            'marque'             => $a->marque,
            'modele'             => $a->modele,
            'etat'               => $a->etat,
            'quantite'           => (int) $a->quantite,
            'caution'            => (float) $a->caution,
            'valeur'             => $a->valeur !== null ? (float) $a->valeur : null,
            'categorie_id'       => (int) $a->categorie_id,
            'categorie'          => $a->categorie,
            'ville'              => $a->ville,
            'latitude'           => $a->latitude !== null ? (float) $a->latitude : null,
            'longitude'          => $a->longitude !== null ? (float) $a->longitude : null,
            'prix_par_jour'      => (float) $a->prix_par_jour,
            'frais_livraison'    => (float) $a->frais_livraison,
            'livraison_possible' => (bool) $a->livraison_possible,
            'date_dispo_debut'   => substr((string) $a->date_dispo_debut, 0, 10),
            'date_dispo_fin'     => substr((string) $a->date_dispo_fin, 0, 10),
            'photo_url'          => $a->photo ? '/storage/' . ltrim($a->photo, '/') : null,
            'statut'             => $a->statut,
        ];
    }
//verifier que une annonce existe et que appartient au partenaire
 private function annonceDuPartenaire(int $id, int $partenaireId): object
    {
        $annonce = $this->requeteAnnonces()->where('a.id', $id)->first();

        abort_if(! $annonce, 404, 'Annonce introuvable.');
        abort_if((int) $annonce->partenaire_id !== $partenaireId, 403, "Cette annonce ne vous appartient pas.");

        return $annonce;
    }
//toutes annonces de partenaire(active et archiver)
//get/api/partenaire/annoces
public function lister(Request $request)
{
    $user = $this->partenaireConnecte($request);

    $query = $this->requeteAnnonces()
        ->where('o.partenaire_id', $user->id);

    // Filtrer par statut si un statut est envoyé
    if ($request->filled('statut')) {
        $query->where('a.statut', $request->statut);
    }
    $annonces = $query
        ->orderByDesc('a.created_at')
        ->orderByDesc('a.id')
        ->get()
        ->map(fn ($a) => $this->formaterAnnonce($a));
  
    return response()->json(['data' => $annonces]);
}
//get/api/annoces/id
public function afficherId(Request $request, int $id)
{
    $user = $this->partenaireConnecte($request);
    $annonce = $this->annonceDuPartenaire($id, $user->id);

    $data = $this->formaterAnnonce($annonce);

    $data['photos'] = DB::table('photos_objets')
        ->where('objet_id', $annonce->objet_id)
        ->orderBy('ordre')
        ->pluck('chemin')
        ->map(fn ($chemin) => '/storage/' . ltrim($chemin, '/'))
        ->all();

    return response()->json(['data' => $data]);
}

//get/api/annonces/id affchier
//modfier patch/ api/modifier
 public function modifier(Request $request, int $id)
    {
        //on verifier que c'est le partanire 
        //annoces et pour lui
        $user = $this->partenaireConnecte($request);
        $annonce = $this->annonceDuPartenaire($id, $user->id);
        //verifeir les donnes recues depuis le frontend
        $d = $request->validate([
            // objet//utilser sometimes car le partnaire peut ne pas modifier toutes les donnes
            'nom'          => 'sometimes|required|string|max:120',
            'categorie_id' => 'sometimes|required|integer|exists:categories,id',
            'description'  => 'sometimes|nullable|string|max:5000',
            'marque'       => 'sometimes|nullable|string|max:80',
            'modele'       => 'sometimes|nullable|string|max:80',
            'etat'         => 'sometimes|required|in:neuf,bon,use',
            'quantite'     => 'sometimes|required|integer|min:1|max:999',
            'caution'      => 'sometimes|required|numeric|min:0|max:99999999',
            'valeur'       => 'sometimes|nullable|numeric|min:0|max:99999999',
            // annonce
            'prix_par_jour'      => 'sometimes|required|numeric|gt:0|max:99999999',
            'ville'              => 'sometimes|required|string|max:80',
            'latitude'           => 'sometimes|nullable|numeric|between:-90,90',
            'longitude'          => 'sometimes|nullable|numeric|between:-180,180',
            'date_dispo_debut'   => 'sometimes|required|date',
            'date_dispo_fin'     => 'sometimes|required|date',
            'livraison_possible' => 'sometimes|required|boolean',
            'frais_livraison'    => 'sometimes|nullable|numeric|min:0|max:99999999',
        ]);
        //pour la date 
        $debut = $d['date_dispo_debut'] ?? $annonce->date_dispo_debut;
         $fin = $d['date_dispo_fin'] ?? $annonce->date_dispo_fin;
         //verifant la date de fin et apres le debut
         if (substr((string) $fin, 0, 10) < substr((string) $debut, 0, 10)) {
         throw ValidationException::withMessages([
        'date_dispo_fin' => ['La date de fin doit être après la date de début.'],
         ]);}
         //on verifier la nouvelle valaur de livarison
         $livraison = array_key_exists('livraison_possible', $d)
         ?(bool) $d['livraison_possible']
         : (bool) $annonce->livraison_possible;
         //si la livraison nexiste pas 
           if (! $livraison) {
            $d['frais_livraison'] = 0;
        }

        //inserer dans pla bd
        $champsObjet = ['nom', 'categorie_id', 'description', 'marque', 'modele',
                        'etat', 'quantite', 'caution', 'valeur'];
        $champsAnnonce = ['prix_par_jour', 'ville', 'latitude', 'longitude',
                          'date_dispo_debut', 'date_dispo_fin', 'frais_livraison'];

        $changementsNotifies = [];
        $ancienPrix = number_format((float) $annonce->prix_par_jour, 2, '.', '');
        $nouveauPrix = number_format(
            (float) ($d['prix_par_jour'] ?? $annonce->prix_par_jour),
            2,
            '.',
            ''
        );
        if ($ancienPrix !== $nouveauPrix) {
            $changementsNotifies[] = 'prix journalier';
        }

        $anciennesDates = substr((string) $annonce->date_dispo_debut, 0, 10)
            . ' au '
            . substr((string) $annonce->date_dispo_fin, 0, 10);
        $nouvellesDates = substr((string) ($d['date_dispo_debut'] ?? $annonce->date_dispo_debut), 0, 10)
            . ' au '
            . substr((string) ($d['date_dispo_fin'] ?? $annonce->date_dispo_fin), 0, 10);
        if ($anciennesDates !== $nouvellesDates) {
            $changementsNotifies[] = 'dates de disponibilité';
        }

        $messageModification = $changementsNotifies
            ? 'L’annonce "' . $annonce->nom . '" a été mise à jour : '
                . implode(' ; ', $changementsNotifies) . '.'
            : null;

        DB::transaction(function () use (
            $d,
            $annonce,
            $champsObjet,
            $champsAnnonce,
            $livraison,
            $messageModification
        ) {
            $objet = array_intersect_key($d, array_flip($champsObjet));
            $ann   = array_intersect_key($d, array_flip($champsAnnonce));
            if (array_key_exists('livraison_possible', $d)) {
                $ann['livraison_possible'] = $livraison ? 1 : 0;
            }

            if ($objet) {
                DB::table('objets')->where('id', $annonce->objet_id)->update($objet);
            }
            if ($ann) {
                DB::table('annonces')->where('id', $annonce->annonce_id)->update($ann);
            }
            if ($messageModification !== null) {
                $this->notifierAbonnesObjet(
                    (int) $annonce->objet_id,
                    (int) $annonce->annonce_id,
                    $messageModification
                );
            }
        });

        $maj = $this->requeteAnnonces()->where('a.id', $id)->first();
        //retourne au react
        return response()->json([
            'message' => 'Annonce modifiée.',
            'data'    => $this->formaterAnnonce($maj),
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

     //patch/api/partenaire/annoces/id/statut
    //pour changement de statut activer ou archiver une annonce
    public function changerStatut(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);
        $this->annonceDuPartenaire($id, $user->id);

        $d = $request->validate([
            'statut' => 'required|in:active,archivee',
        ]);

        DB::table('annonces')->where('id', $id)->update(['statut' => $d['statut']]);

        $maj = $this->requeteAnnonces()->where('a.id', $id)->first();

        return response()->json([
            'message' => $d['statut'] === 'archivee' ? 'Annonce archivée.' : 'Annonce réactivée.',
            'data'    => $this->formaterAnnonce($maj),
        ]);
    }

}

   


