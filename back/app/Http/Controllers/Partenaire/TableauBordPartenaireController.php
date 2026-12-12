<?php
namespace App\Http\Controllers\Partenaire;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;
use Carbon\CarbonPeriod;

class TableauBordPartenaireController extends Controller
{
    /**
     * Vérifier le rôle du compte connecté.
     */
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

    /**
     * Récupérer la période demandée.
     */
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

    /**
     * Appliquer le filtre de dates aux réservations terminées.
     */
    private function appliquerFiltreDates($query, string $dateDebut, string $dateFin)
    {
        return $query
            ->whereRaw(
                'DATE(COALESCE(r.date_retour, r.date_fin)) BETWEEN ? AND ?',
                [$dateDebut, $dateFin]
            );
    }

    /**
     * API 1 : Statistiques du tableau de bord.
     *
     * GET /api/partenaire/tableau-bord/statistiques
     */
    public function statistiques(Request $request)
    {
        $erreur = $this->verifierPartenaire($request);

        if ($erreur) {
            return $erreur;
        }

        $partenaireId = $request->user()->id;

        [$dateDebut, $dateFin] = $this->recupererPeriode($request);

        // Nombre d'annonces actuellement actives.
        $annoncesActives = DB::table('annonces as a')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->where('o.partenaire_id', $partenaireId)
            ->where('a.statut', 'active')
            ->count('a.id');

        // Nombre de demandes de réservation en attente.
        $demandesEnAttente = DB::table('reservations as r')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->where('o.partenaire_id', $partenaireId)
            ->where('r.statut', 'en_attente')
            ->count('r.id');

        // Nombre de réservations terminées pendant la période.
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

    /**
     * API 2 : Classement des annonces et évolution quotidienne.
     *
     * GET /api/partenaire/tableau-bord/activite
     */
    public function activite(Request $request)
    {
        $erreur = $this->verifierPartenaire($request);

        if ($erreur) {
            return $erreur;
        }

        $partenaireId = $request->user()->id;

        [$dateDebut, $dateFin] = $this->recupererPeriode($request);

        // Réservations terminées pendant la période,
        // regroupées par annonce.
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

        // Générer toutes les dates de la période,
        // même si aucune réservation n'est terminée certains jours.
        $jours = collect(
            CarbonPeriod::create($dateDebut, $dateFin)
        )->map(function ($date) {
            return $date->format('Y-m-d');
        })->values();

        // Garder les trois premières annonces pour le graphique.
        $topAnnonces = $classement->take(3)->values();

        $series = [];

        if ($topAnnonces->isNotEmpty()) {

            $idsAnnonces = $topAnnonces
                ->pluck('annonce_id')
                ->all();

            // Nombre de réservations terminées par annonce et par jour.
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

            // Construire les séries avec 0 lorsqu'il n'y a
            // aucune réservation terminée pour un jour donné.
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
