<?php
namespace App\Http\Controllers\Partenaire;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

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
'etat'         => 'required|in:neuf,bon,utilse',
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
                'photos'        => array_map(fn ($c) => asset('storage/' . $c), $fichiersEnregistresPHOTOS),
            ],
        ], 201);

}}