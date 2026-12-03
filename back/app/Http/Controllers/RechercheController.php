<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
class RechercheController extends Controller{
//fonction  recherche
public function rechercher(Request $request){
    //verifier les parametres avant la recherche
    $f = $request->validate([
    'q'             => 'nullable|string|max:100',
    'ville'         => 'nullable|string|max:80',
    'categorie_id'  => 'nullable|integer|min:1',
    'prix_max'      => 'nullable|numeric|min:0',
    'partenaire_id' => 'nullable|integer|min:1',
    'tri'           => 'nullable|in:recent,prix_asc,prix_desc',
    'par_page'      => 'nullable|integer|min:1|max:50',
]);
//construire la requete sql
$query = DB::table('annonces as a')
->join('objets as o', 'o.id', '=', 'a.objet_id') //liaison avec table objet 
->join('categories as c', 'c.id', '=', 'o.categorie_id')
->join('utilisateurs as u', 'u.id', '=', 'o.partenaire_id')//pour obtenir le nom de partenaire
//les conditions 
->where('a.statut', 'active')
->where('o.archive', 0)
->whereDate('a.date_dispo_fin', '>=', now()->toDateString()) //la date de disponibilte
->select([
    'a.id as annonce_id',
    'o.id as objet_id',
    'o.nom', 'o.marque', 'o.modele', 'o.photo', 'o.etat', 'o.caution',
    'a.prix_par_jour', 'a.ville', 'a.latitude', 'a.longitude',
    'a.date_dispo_debut', 'a.date_dispo_fin',
    'a.livraison_possible', 'a.frais_livraison',
    'c.id as categorie_id', 'c.nom as categorie',
    'u.id as partenaire_id', 'u.surnom as partenaire',
    //identifier les annonces premium a traite apres ok samira 
    DB::raw('(a.premium_fin IS NOT NULL AND a.premium_fin >= CURDATE()) AS premium'),
    //calculer la note moyenne de objet
    DB::raw('(SELECT ROUND(AVG(e.note_objet),1)
            FROM evaluations e
            JOIN reservations r ON r.id = e.reservation_id
            JOIN annonces a2 ON a2.id = r.annonce_id
           WHERE a2.objet_id = o.id AND e.visible = 1
             AND e.note_objet IS NOT NULL) AS note_moyenne'),]);

//recherche par texte

if (!empty($f['q'])) {
    $mot = '%' . addcslashes($f['q'], '%_\\') . '%';

    $query->where(function ($w) use ($mot) {
        $w->where('o.nom', 'like', $mot)
          ->orWhere('o.marque', 'like', $mot)
          ->orWhere('o.modele', 'like', $mot)
          ->orWhere('o.description', 'like', $mot)
          ->orWhere('c.nom', 'like', $mot);
    });
}
//filtre par ville
if (!empty($f['ville'])){
    $query->where('a.ville', $f['ville']);
}
//filtre par categorie
if (!empty($f['categorie_id'])){
    $query->where('o.categorie_id', $f['categorie_id']);
}
//filtre par le prix
if (isset($f['prix_max'])){
    $query->where('a.prix_par_jour', '<=', $f['prix_max']);
}
//filtrer par le partenaire
if (!empty($f['partenaire_id'])){
    $query->where('o.partenaire_id', $f['partenaire_id']);}

//pour les annoces premium on le traite avant les annoces noraml a traite apres ok
$query->orderByDesc('premium');
//choisir le type de tri choisi par utilisateur
match ($f['tri'] ?? 'recent') {//plus recent en premier
    'prix_asc'  => $query->orderBy('a.prix_par_jour'),//les prix les moins chers en premier
    'prix_desc' => $query->orderByDesc('a.prix_par_jour'),//les prix les plus chers en premier
    default     => $query->orderByDesc('a.created_at'),
};
$query->orderByDesc('a.id'); 
//les reultat return vers frontend

return response()->json(
    $query->paginate($f['par_page'] ?? 12)->withQueryString()//appliquer pagination
);
//fonction qui recupere les ville
}
public function villes()
{
    return response()->json(
        DB::table('annonces')
            ->where('statut', 'active')
            ->distinct()//eliminer les doublent
            ->orderBy('ville')//order alphabetique
            ->pluck('ville')//on recuper uniqement la colonne
    );
}
//fonction des categorie

public function categories()
{
    return response()->json(
        DB::table('categories')
            ->orderBy('nom')
            ->get(['id', 'nom', 'icone'])
    );
}
}


?>