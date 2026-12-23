<?php

namespace App\Http\Controllers\Partenaire;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class VersementController extends Controller
{
    private function partPartenaire(string $montantPaye): string
    {//la part de partenaire sur chque location
        return "GREATEST(
            LEAST(($montantPaye), r.total_a_payer)
            - ROUND(LEAST(($montantPaye), r.prix_total) * 0.06, 2),
            0
        )";
    }
     // verifier le partenire
    private function partenaire(Request $request): int
    {
        abort_unless($request->user()->role === 'partenaire', 403);
        return (int) $request->user()->id;
    }
    //les demandes de versement appartinet a un partenaire donnee
    private function versements(int $id)
    {
        return DB::table('versements_partenaires')->where('partenaire_id', $id);
    }
    //calcule la tatale gane par le partenaire
    private function bilan(int $id): array
    {

        $partPartenaire = $this->partPartenaire('SUM(p.montant)');
        $locations = DB::table('paiements as p')
            ->join('reservations as r', 'r.id', '=', 'p.reservation_id')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->where('o.partenaire_id', $id)->where('r.statut', 'terminee')
            ->where('p.type_paiement', 'location')->where('p.statut', 'confirme')
            ->groupBy('r.id', 'r.total_a_payer', 'r.prix_total')
            ->selectRaw("ROUND(100 * ($partPartenaire)) AS credit");
        $gagne = (int) DB::query()->fromSub($locations, 'locations')->sum('credit');
        $reserve = (int) $this->versements($id)->whereIn('statut', ['paye', 'en_attente'])->sum('montant_centimes');
        return ['total_gagne' => $gagne, 'disponible' => max(0, $gagne - $reserve)];
    }
    //le bilan finacier et historique de ces demande
    public function index(Request $request)
    {
        $id = $this->partenaire($request);
        return DB::transaction(function () use ($id) {
            $lignes = $this->versements($id)->orderByDesc('id')->get([
                'id', 'montant_centimes', 'statut', 'created_at', 'traite_at', 'motif', 'reference_virement'
            ]);
            foreach ($lignes as $ligne) {
                $ligne->created_at = Carbon::parse($ligne->created_at)->toIso8601String();
                $ligne->traite_at = $ligne->traite_at ? Carbon::parse($ligne->traite_at)->toIso8601String() : null;
            }
            return response()->json($this->bilan($id) + ['versements' => $lignes]);
        });
    }
    //afficher paiment de location
    public function paiementsLocations(Request $request)
    {
        $id = $this->partenaire($request);
        $filtres = $request->validate([
            'filtre' => 'nullable|in:recus,attente,impayes',
            'page' => 'nullable|integer|min:1',
        ]);
        $partPartenaire = $this->partPartenaire('p.montant');
        $commission = 'ROUND(LEAST(p.montant, r.prix_total) * 0.06, 2)';

        $paiements = DB::table('paiements as p')
            ->join('reservations as r', 'r.id', '=', 'p.reservation_id')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('utilisateurs as c', 'c.id', '=', 'r.client_id')
            ->where('o.partenaire_id', $id)
            ->where('p.type_paiement', 'location')
            ->where('p.statut', 'confirme')
            ->orderByDesc('p.date_paiement')->orderByDesc('p.id')
            ->select([
                'p.id',
                'p.reference_transaction',
                'p.montant',
                DB::raw("$partPartenaire as montant_partenaire"),
                DB::raw("$commission as commission_plateforme"),
                'p.date_paiement',
                'r.id as reservation_id',
                'r.date_debut',
                'r.date_fin',
                'o.nom as equipement',
                'c.surnom as client',
                DB::raw("CONCAT('RES-', r.id) as reference_reservation"),
            ]);

        $reglements = DB::table('paiements')
            ->where('type_paiement', 'location')->where('statut', 'confirme')
            ->groupBy('reservation_id')->selectRaw('reservation_id, SUM(montant) as montant');
        $reservations = DB::table('reservations as r')
            ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('utilisateurs as c', 'c.id', '=', 'r.client_id')
            ->leftJoinSub($reglements, 'reglements', 'reglements.reservation_id', '=', 'r.id')
            ->where('o.partenaire_id', $id)
            ->whereIn('r.statut', ['confirmee', 'en_cours', 'terminee'])
            ->whereRaw('r.total_a_payer > COALESCE(reglements.montant, 0)')
            ->select('r.id', 'o.nom as equipement', 'r.date_debut', 'r.date_fin', 'c.surnom as client')
            ->selectRaw('r.total_a_payer - COALESCE(reglements.montant, 0) as reste_a_payer')
            ->orderByDesc('r.date_fin')->orderByDesc('r.id');

        $aujourdhui = now('Africa/Casablanca')->toDateString();
        $attente = (clone $reservations)->whereNull('r.date_retour')
            ->where('r.statut', '!=', 'terminee')->whereDate('r.date_fin', '>=', $aujourdhui);
        $impayes = $reservations->where(function ($terminee) use ($aujourdhui) {
            $terminee->whereNotNull('r.date_retour')->orWhere('r.statut', 'terminee')
                ->orWhereDate('r.date_fin', '<', $aujourdhui);
        });

        if (isset($filtres['filtre'])) {
            $resultats = match ($filtres['filtre']) {
                'attente' => $attente,
                'impayes' => $impayes,
                default => $paiements,
            };
            return response()->json($resultats->paginate(8)->withQueryString());
        }

        $recus = $paiements->get();
        return response()->json([
            'data' => $recus,
            'total_recu' => round($recus->sum(fn ($p) => (float) $p->montant_partenaire), 2),
            'attente' => $attente->get(),
            'impayes' => $impayes->get(),
        ]);
    }
    //demnder une partie de son solde
    public function demander(Request $request)
    {
        $id = $this->partenaire($request);
        $data = $request->validate(['cle' => 'required|uuid', 'montant_centimes' => 'required|integer|min:1']);
        return DB::transaction(function () use ($id, $data) {
            DB::table('utilisateurs')->where('id', $id)->lockForUpdate()->first();
            $precedent = $this->versements($id)->where('cle', $data['cle'])->first();
            if ($precedent) {
                abort_if((int) $precedent->montant_centimes !== (int) $data['montant_centimes'], 409, 'Demande différente avec la même clé.');
                return response()->json(['id' => $precedent->id]);
            }
            abort_if((int) $data['montant_centimes'] > $this->bilan($id)['disponible'], 409, 'Solde disponible insuffisant.');
            $nouveau = DB::table('versements_partenaires')->insertGetId([
                'partenaire_id' => $id, 'cle' => $data['cle'], 'montant_centimes' => $data['montant_centimes'],
                'created_at' => now()
            ]);
            return response()->json(['id' => $nouveau], 201);
        }, 3);
    }
     //cette fonctionnalite n'est pas utile
    public function traiter(Request $request, int $id)
    {
        abort_unless($request->user()->role === 'admin', 403);
        $data = $request->validate([
            'statut' => 'required|in:paye,rejete',
            'motif' => 'required_if:statut,rejete|nullable|string|max:255',
            'reference_virement' => 'required_if:statut,paye|nullable|string|max:120',
        ]);
        return DB::transaction(function () use ($id, $data) {
            $ligne = DB::table('versements_partenaires')->where('id', $id)->lockForUpdate()->first();
            abort_unless($ligne, 404);
            abort_unless($ligne->statut === 'en_attente', 409, 'Versement déjà traité.');
            DB::table('versements_partenaires')->where('id', $id)->update([
                'statut' => $data['statut'], 'traite_at' => now(),
                'motif' => $data['statut'] === 'rejete' ? $data['motif'] : null,
                'reference_virement' => $data['statut'] === 'paye' ? $data['reference_virement'] : null,
            ]);
            return response()->json(['id' => $id, 'statut' => $data['statut']]);
        });
    }
}
