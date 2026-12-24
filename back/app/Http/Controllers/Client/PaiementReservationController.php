<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class PaiementReservationController extends Controller
{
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

    //recupere reserv
    private function reservation(int $id, Request $request, bool $verrouiller = false): object
    {
        $user = $request->user();
        abort_unless($user->hasActiveRole('client'), 403);

        $requete = DB::table('reservations')
            ->where('id', $id)
            ->where('client_id', $user->id);

        $reservation = $verrouiller ? $requete->lockForUpdate()->first() : $requete->first();
        abort_unless($reservation, 404);

        return $reservation;
    }

    private function paiements(int $id)
    {
        return DB::table('paiements')
            ->where('reservation_id', $id)
            ->where('type_paiement', 'location')
            ->where('statut', 'confirme');
    }

    private function equipement(object $reservation): object
    {
        $objet = DB::table('annonces as a')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('utilisateurs as p', 'p.id', '=', 'o.partenaire_id')
            ->where('a.id', $reservation->annonce_id)
            ->first(['o.nom', 'o.photo', 'o.partenaire_id', 'p.surnom as partenaire']);

        abort_unless($objet, 404);

        return $objet;
    }

    private function centimes($montant): int
    {
        return (int) round((float) $montant * 100);
    }

    private function totalCentimes(object $reservation): int
    {
        return $this->centimes($reservation->prix_total)
            + $this->centimes($reservation->frais_livraison)
            + $this->centimes($reservation->caution_montant);
    }

    private function restant(object $reservation, int $paye): int
    {
        return max(0, $this->totalCentimes($reservation) - $paye);
    }

    private function reponse(object $reservation, object $objet): array
    {
        $paiements = $this->paiements($reservation->id)->orderByDesc('id')->get();
        $paye = $paiements->sum(fn ($paiement) => $this->centimes($paiement->montant));
        $restant = $this->restant($reservation, $paye);
        $total = $this->totalCentimes($reservation);
        $paiement = $paiements->first();

        return [
            'reservation_id' => (int) $reservation->id,
            'reference' => 'RES-' . $reservation->id,
            'statut' => $reservation->statut,
            'mode_paiement' => $reservation->mode_paiement ?? null,
            'equipement' => $objet->nom,
            'photo' => $this->urlPhoto($objet->photo),
            'partenaire' => $objet->partenaire,
            'date_debut' => $reservation->date_debut,
            'date_fin' => $reservation->date_fin,
            'prix_location' => (float) $reservation->prix_total,
            'frais_livraison' => (float) $reservation->frais_livraison,
            'total_a_payer' => $total / 100,
            'caution' => (float) $reservation->caution_montant,
            'reste_a_payer' => $restant / 100,
            'paiement_partiel' => $paye > 0 && $paye < $total,
            'peut_payer' => $reservation->statut === 'confirmee' && $paye === 0 && $restant > 0
                && (int) $objet->partenaire_id !== (int) $reservation->client_id,
            'paiement' => $paiement ? [
                'montant' => (float) $paiement->montant,
                'statut' => $paiement->statut,
                'reference_transaction' => $paiement->reference_transaction,
                'date_paiement' => $paiement->date_paiement
                    ? Carbon::parse($paiement->date_paiement)->toIso8601String() : null,
            ] : null,
        ];
    }

    public function afficher(Request $request, int $id)
    {
        $reservation = $this->reservation($id, $request);

        return response()->json($this->reponse($reservation, $this->equipement($reservation)));
    }

    public function payer(Request $request, int $id)
    {
        $donnees = $request->validate(['cle_idempotence' => ['required', 'uuid']]);

        return DB::transaction(function () use ($request, $id, $donnees) {
            $reservation = $this->reservation($id, $request, true);
            $objet = $this->equipement($reservation);
            abort_if((int) $objet->partenaire_id === (int) $reservation->client_id, 403);

            $etat = $this->reponse($reservation, $objet);
            if ($etat['paiement'] && $etat['reste_a_payer'] == 0) {
                return response()->json($etat);
            }

            abort_if(
                $etat['paiement_partiel'],
                409,
                'Le paiement par carte doit couvrir le montant total en une seule fois.',
            );
            abort_unless($etat['peut_payer'], 409, 'Cette réservation ne peut pas être payée.');
            $reference = 'LOC-' . substr(hash('sha256', $id . ':' . strtolower($donnees['cle_idempotence'])), 0, 24);
            $date = now();

            DB::table('paiements')->insert([
                'reservation_id' => $id,
                'type_paiement' => 'location',
                'montant' => $etat['total_a_payer'],
                'statut' => 'confirme',
                'reference_transaction' => $reference,
                'date_paiement' => $date,
                'created_at' => $date,
                'updated_at' => $date,
            ]);

            return response()->json($this->reponse($reservation, $objet), 201);
        }, 3);
    }
}
