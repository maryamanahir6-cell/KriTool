<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
class RechercheController extends Controller{
private const PREMIUM_ACTIF = '(a.premium_fin >= CURDATE() AND (a.premium_debut IS NULL OR a.premium_debut <= CURDATE()))';
private const VILLES_MAROC = [
    'Agadir',
    'Al Hoceïma',
    'Asilah',
    'Azemmour',
    'Azrou',
    'Beni Mellal',
    'Berkane',
    'Berrechid',
    'Boujdour',
    'Bouskoura',
    'Casablanca',
    'Chefchaouen',
    'Dakhla',
    'El Hajeb',
    'El Jadida',
    'Errachidia',
    'Essaouira',
    'Fès',
    'Figuig',
    'Fnideq',
    'Fquih Ben Salah',
    'Guelmim',
    'Guercif',
    'Ifrane',
    'Imouzzer Kandar',
    'Inzegane',
    'Jerada',
    'Kénitra',
    'Khémisset',
    'Khénifra',
    'Khouribga',
    'Laâyoune',
    'Larache',
    'Marrakech',
    'Martil',
    'Meknès',
    'Midelt',
    'Mohammédia',
    'Nador',
    'Ouarzazate',
    'Oujda',
    'Rabat',
    'Safi',
    'Salé',
    'Sefrou',
    'Settat',
    'Sidi Bennour',
    'Sidi Kacem',
    'Sidi Slimane',
    'Tan-Tan',
    'Tanger',
    'Taourirt',
    'Taroudant',
    'Taza',
    'Témara',
    'Tétouan',
    'Tinghir',
    'Tiznit',
    'Youssoufia',
    'Zagora',
];
private const VILLES_EQUIVALENTES = [
    'Tétouan' => ['Tétouan', 'Tetouan', 'Tétuan', 'Tetuan'],
];

private function urlPhoto(?string $chemin): ?string
{
    if ($chemin === null || $chemin === '') {
        return null;
    }

    if (preg_match('/^https?:\/\//i', $chemin)) {
        return $chemin;
    }

    $cheminLocal = preg_replace('#^(?:storage/)+#i', '', ltrim($chemin, '/'));

    return '/storage/' . $cheminLocal;
}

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
        ->whereNotExists(function ($query) { // verif  pas réservation qui rend l'objet indisponible.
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
            'o.caution',
            'a.prix_par_jour', 'a.ville', 'a.latitude', 'a.longitude',
            'a.date_dispo_debut', 'a.date_dispo_fin',
            'a.livraison_possible', 'a.frais_livraison',
            'c.id as categorie_id', 'c.nom as categorie',
            'u.id as partenaire_id', 'u.surnom as partenaire',
            DB::raw('COALESCE(' . self::PREMIUM_ACTIF . ', 0) AS premium'),
            DB::raw('(SELECT ROUND(AVG(e.note_objet),1)
                FROM evaluations e
                JOIN reservations r ON r.id = e.reservation_id
                JOIN annonces a2 ON a2.id = r.annonce_id
                WHERE a2.objet_id = o.id AND e.visible = 1
                  AND e.note_objet IS NOT NULL) AS note_moyenne'),
        ]);
}


public function rechercher(Request $request){

    $f = $request->validate([
    'q'             => 'nullable|string|max:100',
    'ville'         => 'nullable|string|max:80',
    'categorie_id'  => 'nullable|integer|min:1',
    'prix_max'      => 'nullable|numeric|min:0',
    'partenaire_id' => 'nullable|integer|min:1',
    'tri'           => 'nullable|in:recent,prix_asc,prix_desc',
    'par_page'      => 'nullable|integer|min:1|max:50',
    'premium'       => 'nullable|boolean',
]);
$query = $this->requeteAnnoncesDisponibles();

if (!empty($f['premium'])) {
    $query->whereRaw(self::PREMIUM_ACTIF);
}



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

if (!empty($f['ville'])){
    $villesEquivalentes = self::VILLES_EQUIVALENTES[$f['ville']] ?? [$f['ville']];
    $query->whereIn('a.ville', $villesEquivalentes);
}

if (!empty($f['categorie_id'])){
    $query->where('o.categorie_id', $f['categorie_id']);
}

if (isset($f['prix_max'])){
    $query->where('a.prix_par_jour', '<=', $f['prix_max']);
}

if (!empty($f['partenaire_id'])){
    $query->where('o.partenaire_id', $f['partenaire_id']);}


$query->orderByDesc('premium');

match ($f['tri'] ?? 'recent') {
    'prix_asc'  => $query->orderBy('a.prix_par_jour'),
    'prix_desc' => $query->orderByDesc('a.prix_par_jour'),
    default     => $query->orderByDesc('a.created_at'),
};
$query->orderByDesc('a.id');


$annonces = $query->paginate($f['par_page'] ?? 12)->withQueryString();

$objetIds = $annonces->getCollection()->pluck('objet_id')->filter()->unique()->values();
$photosParObjet = $objetIds->isEmpty()
    ? collect()
    : DB::table('photos_objets')
        ->whereIn('objet_id', $objetIds)
        ->orderBy('ordre')
        ->orderBy('id')
        ->get(['objet_id', 'chemin'])
        ->groupBy('objet_id');

$annonces->getCollection()->transform(function ($item) use ($photosParObjet) {
    $photos = ($photosParObjet->get($item->objet_id) ?? collect())
        ->map(fn ($p) => $this->urlPhoto($p->chemin))
        ->values()
        ->all();
    if (empty($photos) && !empty($item->photo)) {
        $photos = [$this->urlPhoto($item->photo)];
    }
    $item->photo = $this->urlPhoto($item->photo);
    $item->photos = $photos;
    return $item;
});

return response()->json($annonces);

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
    $annonce->caution = (float) $annonce->caution;
    $annonce->prix_par_jour = (float) $annonce->prix_par_jour;
    $annonce->latitude = $annonce->latitude !== null ? (float) $annonce->latitude : null;
    $annonce->longitude = $annonce->longitude !== null ? (float) $annonce->longitude : null;
    $annonce->livraison_possible = (bool) $annonce->livraison_possible;
    $annonce->frais_livraison = (float) $annonce->frais_livraison;
    $annonce->premium = (bool) $annonce->premium;
    $annonce->note_moyenne = $annonce->note_moyenne !== null
        ? (float) $annonce->note_moyenne
        : null;
    $annonce->avis_objet = DB::table('evaluations as e')
        ->join('reservations as r', 'r.id', '=', 'e.reservation_id')
        ->join('annonces as a2', 'a2.id', '=', 'r.annonce_id')
        ->join('utilisateurs as u', 'u.id', '=', 'e.auteur_id')
        ->where('a2.objet_id', $annonce->objet_id)
        ->where('e.type_evaluation', 'client_vers_partenaire')
        ->where('e.visible', 1)
        ->whereNotNull('e.date_reponse')
        ->whereNotNull('e.note_objet')
        ->whereNotNull('e.commentaire_objet')
        ->where('e.commentaire_objet', '<>', '')
        ->select([
            'e.id',
            'u.surnom as auteur',
            'e.note_objet as note',
            'e.commentaire_objet as commentaire',
            'e.date_reponse as date_publication',
        ])
        ->orderByDesc('e.date_reponse')
        ->get()
        ->map(fn ($avis) => [
            'id' => (int) $avis->id,
            'auteur' => trim((string) $avis->auteur) ?: 'Client',
            'note' => (int) $avis->note,
            'commentaire' => $avis->commentaire,
            'date_publication' => $avis->date_publication,
        ])
        ->values();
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
    $annonce->photo = $this->urlPhoto($annonce->photo);
    $annonce->photos = DB::table('photos_objets')
        ->where('objet_id', $annonce->objet_id)
        ->orderBy('ordre')
        ->orderBy('id')
        ->pluck('chemin')
        ->map(fn ($chemin) => $this->urlPhoto($chemin))
        ->all();

    return response()->json($annonce);
}

public function villes()
{
    return response()->json(self::VILLES_MAROC);
}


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