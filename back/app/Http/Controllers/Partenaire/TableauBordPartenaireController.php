<?php
namespace App\Http\Controllers\Partenaire;

use App\Http\Controllers\Controller;
use App\Services\ClotureLocations;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use Carbon\CarbonPeriod;

class TableauBordPartenaireController extends Controller
{

    private function verifierPartenaire(Request $request)
    {
        $utilisateur = $request->user();

        if (!$utilisateur || $utilisateur->role !== 'partenaire') {
            return response()->json([
                'message' => 'Accès réservé aux partenaires.'
            ], 403);
        }

        return null;
    }


    private function recupererPeriode(Request $request): array
    {
        $filtre = $request->query('filtre', 'aujourd_hui');

        if (!in_array($filtre, ['aujourd_hui', 'personnalise'], true)) {
            abort(422, 'Filtre invalide.');
        }

        if ($filtre === 'aujourd_hui') {
            $date = Carbon::today('Africa/Casablanca')->toDateString();

            return [$date, $date];
        }

        $dates = $request->validate([
            'date_debut' => ['required', 'date_format:Y-m-d'],
            'date_fin' => [
                'required',
                'date_format:Y-m-d',
                'after_or_equal:date_debut'
            ],
        ]);

        return [$dates['date_debut'], $dates['date_fin']];
    }


    private function appliquerFiltreDates($query, string $dateDebut, string $dateFin)
    {
        return $query
            ->whereRaw(
                'DATE(COALESCE(r.date_retour, r.date_fin)) BETWEEN ? AND ?',
                [$dateDebut, $dateFin]
            );
    }


    public function statistiques(Request $request, ClotureLocations $cloture)
    {
        $erreur = $this->verifierPartenaire($request);

        if ($erreur) {
            return $erreur;
        }

        $partenaireId = $request->user()->id;
        $cloture->pourPartenaire($partenaireId);

        [$dateDebut, $dateFin] = $this->recupererPeriode($request);


        $annoncesActives = DB::table('annonces as a')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->where('o.partenaire_id', $partenaireId)
            ->where('a.statut', 'active')
            ->count('a.id');


        $demandesEnAttente = DB::table('reservations as r')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->where('o.partenaire_id', $partenaireId)
            ->where('r.statut', 'en_attente')
            ->count('r.id');


        $queryLocations = DB::table('reservations as r')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->where('o.partenaire_id', $partenaireId)
            ->where('r.statut', 'terminee');

        $this->appliquerFiltreDates(
            $queryLocations,
            $dateDebut,
            $dateFin
        );

        $locationsTerminees = $queryLocations->count('r.id');

        return response()->json([
            'annonces_actives' => (int) $annoncesActives,
            'demandes_en_attente' => (int) $demandesEnAttente,
            'locations_terminees' => (int) $locationsTerminees,
        ]);
    }


    public function activite(Request $request, ClotureLocations $cloture)
    {
        $erreur = $this->verifierPartenaire($request);

        if ($erreur) {
            return $erreur;
        }

        $partenaireId = $request->user()->id;
        $cloture->pourPartenaire($partenaireId);

        [$dateDebut, $dateFin] = $this->recupererPeriode($request);



        $queryClassement = DB::table('reservations as r')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->where('o.partenaire_id', $partenaireId)
            ->where('r.statut', 'terminee');

        $this->appliquerFiltreDates(
            $queryClassement,
            $dateDebut,
            $dateFin
        );

        $classement = $queryClassement
            ->select(
                'a.id as annonce_id',
                'o.nom'
            )
            ->selectRaw('COUNT(r.id) as locations_terminees')
            ->groupBy('a.id', 'o.nom')
            ->orderByDesc('locations_terminees')
            ->orderBy('a.id')
            ->get()
            ->map(function ($ligne) {
                return [
                    'annonce_id' => (int) $ligne->annonce_id,
                    'nom' => $ligne->nom,
                    'locations_terminees' => (int) $ligne->locations_terminees,
                ];
            })
            ->values();



        $jours = collect(
            CarbonPeriod::create($dateDebut, $dateFin)
        )->map(function ($date) {
            return $date->format('Y-m-d');
        })->values();


        $topAnnonces = $classement->take(3)->values();

        $series = [];

        if ($topAnnonces->isNotEmpty()) {

            $idsAnnonces = $topAnnonces
                ->pluck('annonce_id')
                ->all();


            $queryJours = DB::table('reservations as r')
                ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
                ->join('objets as o', 'o.id', '=', 'a.objet_id')
                ->where('o.partenaire_id', $partenaireId)
                ->where('r.statut', 'terminee')
                ->whereIn('a.id', $idsAnnonces);

            $this->appliquerFiltreDates(
                $queryJours,
                $dateDebut,
                $dateFin
            );

            $locationsParJour = $queryJours
                ->select('a.id as annonce_id')
                ->selectRaw(
                    'DATE(COALESCE(r.date_retour, r.date_fin)) as jour'
                )
                ->selectRaw('COUNT(r.id) as total')
                ->groupBy(
                    'a.id',
                    DB::raw('DATE(COALESCE(r.date_retour, r.date_fin))')
                )
                ->get();



            foreach ($topAnnonces as $annonce) {

                $valeurs = [];

                foreach ($jours as $jour) {

                    $ligne = $locationsParJour->first(
                        function ($item) use ($annonce, $jour) {
                            return (int) $item->annonce_id === $annonce['annonce_id']
                                && $item->jour === $jour;
                        }
                    );

                    $valeurs[] = $ligne ? (int) $ligne->total : 0;
                }

                $series[] = [
                    'annonce_id' => $annonce['annonce_id'],
                    'valeurs' => $valeurs,
                ];
            }
        }

        return response()->json([
            'classement' => $classement,
            'jours' => $jours,
            'series' => $series,
        ]);
    }
}
