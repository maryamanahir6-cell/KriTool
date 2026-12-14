<?php
namespace App\Http\Controllers;

use App\Services\DisponibiliteAnnonce;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
class RechercheController extends Controller{
private function requeteAnnoncesDisponibles()
{
    return DB::table('annonces as a')
        ->join('objets as o', 'o.id', '=', 'a.objet_id')
        ->join('categories as c', 'c.id', '=', 'o.categorie_id')
        ->join('utilisateurs as u', 'u.id', '=', 'o.partenaire_id')
        ->where('a.statut', 'active')
        ->where('o.archive', 0)
        ->whereDate('a.date_dispo_debut', '<=', now()->toDateString())
        ->whereDate('a.date_dispo_fin', '>=', now()->toDateString())
        ->whereNotExists(function ($query) {
            $query->selectRaw('1')
                ->from('reservations as r')
                ->join(
                    'annonces as reservation_annonce',
                    'reservation_annonce.id',
                    '=',
                    'r.annonce_id'
                )
                ->whereColumn('reservation_annonce.objet_id', 'o.id')
                ->where(function ($statuts) {
                    $statuts->where('r.statut', 'en_attente')
                        ->orWhere(function ($confirmee) {
                            $confirmee
                                ->whereIn('r.statut', ['confirmee', 'terminee'])
                                ->whereDate('r.date_fin', '>=', now()->toDateString());
                        });
                });
        })
        ->select([
            'a.id as annonce_id',
            'o.id as objet_id',
            'o.nom', 'o.description', 'o.marque', 'o.modele', 'o.photo', 'o.etat',
            'o.quantite', 'o.caution', 'o.valeur',
            'a.prix_par_jour', 'a.ville', 'a.latitude', 'a.longitude',
            'a.date_dispo_debut', 'a.date_dispo_fin',
            'a.livraison_possible', 'a.frais_livraison',
            'c.id as categorie_id', 'c.nom as categorie',
            'u.id as partenaire_id', 'u.surnom as partenaire',
            DB::raw('(a.premium_fin IS NOT NULL AND a.premium_fin >= CURDATE()) AS premium'),
            DB::raw('(SELECT ROUND(AVG(e.note_objet),1)
                FROM evaluations e
                JOIN reservations r ON r.id = e.reservation_id
                JOIN annonces a2 ON a2.id = r.annonce_id
                WHERE a2.objet_id = o.id AND e.visible = 1
                  AND e.note_objet IS NOT NULL) AS note_moyenne'),
        ]);
}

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
$query = $this->requeteAnnoncesDisponibles();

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

public function afficher(int $id)
{
    $annonce = $this->requeteAnnoncesDisponibles()
        ->where('a.id', $id)
        ->first();

    if (! $annonce) {
        return response()->json(['message' => 'Annonce introuvable.'], 404);
    }

    $annonce->annonce_id = (int) $annonce->annonce_id;
    $annonce->objet_id = (int) $annonce->objet_id;
    $annonce->categorie_id = (int) $annonce->categorie_id;
    $annonce->partenaire_id = (int) $annonce->partenaire_id;
    $annonce->quantite = (int) $annonce->quantite;
    $annonce->caution = (float) $annonce->caution;
    $annonce->valeur = $annonce->valeur !== null ? (float) $annonce->valeur : null;
    $annonce->prix_par_jour = (float) $annonce->prix_par_jour;
    $annonce->latitude = $annonce->latitude !== null ? (float) $annonce->latitude : null;
    $annonce->longitude = $annonce->longitude !== null ? (float) $annonce->longitude : null;
    $annonce->livraison_possible = (bool) $annonce->livraison_possible;
    $annonce->frais_livraison = (float) $annonce->frais_livraison;
    $annonce->premium = (bool) $annonce->premium;
    $annonce->note_moyenne = $annonce->note_moyenne !== null
        ? (float) $annonce->note_moyenne
        : null;
    $evaluationPartenaire = DB::table('evaluations')
        ->where('cible_id', $annonce->partenaire_id)
        ->where('type_evaluation', 'client_vers_partenaire')
        ->where('visible', 1)
        ->whereNotNull('note_personne')
        ->selectRaw('AVG(note_personne) as moyenne, COUNT(*) as nombre')
        ->first();
    $annonce->note_partenaire_moyenne = $evaluationPartenaire->moyenne !== null
        ? round((float) $evaluationPartenaire->moyenne, 2)
        : null;
    $annonce->nombre_avis_partenaire = (int) $evaluationPartenaire->nombre;
    $annonce->photo = $annonce->photo
        ? '/storage/' . ltrim($annonce->photo, '/')
        : null;
    $annonce->photos = DB::table('photos_objets')
        ->where('objet_id', $annonce->objet_id)
        ->orderBy('ordre')
        ->orderBy('id')
        ->pluck('chemin')
        ->map(fn ($chemin) => '/storage/' . ltrim($chemin, '/'))
        ->all();

    return response()->json($annonce);
}

public function disponibilites(int $id)
{
    $annonce = DB::table('annonces as a')
        ->join('objets as o', 'o.id', '=', 'a.objet_id')
        ->where('a.id', $id)
        ->where('a.statut', 'active')
        ->where('o.archive', 0)
        ->whereDate('a.date_dispo_fin', '>=', now()->toDateString())
        ->first([
            'a.id as annonce_id',
            'o.id as objet_id',
            DB::raw('1 AS quantite'),
            'a.date_dispo_debut',
            'a.date_dispo_fin',
        ]);

    if (! $annonce) {
        return response()->json(['message' => 'Annonce introuvable.'], 404);
    }

    $reservations = DisponibiliteAnnonce::reservationsConfirmees(
        (int) $annonce->objet_id,
        substr((string) $annonce->date_dispo_debut, 0, 10),
        substr((string) $annonce->date_dispo_fin, 0, 10)
    )->map(fn ($reservation) => [
        'date_debut' => substr((string) $reservation->date_debut, 0, 10),
        'date_fin' => substr((string) $reservation->date_fin, 0, 10),
        'quantite' => (int) $reservation->quantite,
    ])->values();

    return response()->json([
        'quantite_totale' => 1,
        'reservations' => $reservations,
    ]);
}

public function villes()
{
    return response()->json(
        $this->requeteAnnoncesDisponibles()
            ->reorder()
            ->distinct()
            ->orderBy('a.ville')
            ->pluck('a.ville')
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