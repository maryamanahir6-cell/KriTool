<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use Carbon\CarbonImmutable;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReservationController extends Controller
{
    public function creer(Request $request)
    {
        $client = $request->user();
        abort_if(!$client->hasActiveRole('client'), 403, 'Cette action est réservée aux clients.');

        $data = $request->validate([
            'annonce_id' => 'required|integer|min:1',
            'quantite' => 'sometimes|required|integer|min:1|max:999',
            'date_debut' => 'required|date_format:Y-m-d|after_or_equal:today',
            'date_fin' => 'required|date_format:Y-m-d|after_or_equal:date_debut',
            'mode_recuperation' => 'required|in:main,livraison',
            'mode_retour' => 'required|in:main,livraison',
            'adresse_livraison' => 'nullable|string|max:255',
        ]);

        $reservation = DB::transaction(function () use ($data, $client) {
            $annonce = DB::table('annonces')
                ->where('id', $data['annonce_id'])
                ->lockForUpdate()
                ->first();

            abort_if(!$annonce || $annonce->statut !== 'active', 404, 'Annonce introuvable ou inactive.');

            $objet = DB::table('objets')
                ->where('id', $annonce->objet_id)
                ->lockForUpdate()
                ->first();

            abort_if(!$objet || (bool) $objet->archive, 404, 'Objet introuvable.');

            if ((int) $objet->partenaire_id === (int) $client->id) {
                throw new HttpResponseException(response()->json([
                    'message' => 'Vous ne pouvez pas réserver votre propre équipement.',
                ], 403));
            }

            $aujourdHui = now()->toDateString();
            $dateDispoDebut = substr((string) $annonce->date_dispo_debut, 0, 10);
            $dateDispoFin = substr((string) $annonce->date_dispo_fin, 0, 10);

            if ($aujourdHui < $dateDispoDebut || $aujourdHui > $dateDispoFin) {
                abort(404, 'Annonce introuvable ou indisponible.');
            }

            if (
                $data['date_debut'] < $dateDispoDebut
                || $data['date_fin'] > $dateDispoFin
            ) {
                throw ValidationException::withMessages([
                    'date_debut' => ['Les dates demandées sont en dehors de la période de disponibilité de l’annonce.'],
                ]);
            }

            $quantite = (int) ($data['quantite'] ?? 1);
            if ($quantite > (int) $objet->quantite) {
                throw ValidationException::withMessages([
                    'quantite' => ['La quantité demandée dépasse le stock disponible.'],
                ]);
            }

            $reservationActive = DB::table('reservations as r')
                ->join(
                    'annonces as reservation_annonce',
                    'reservation_annonce.id',
                    '=',
                    'r.annonce_id'
                )
                ->where('reservation_annonce.objet_id', $objet->id)
                ->where(function ($statuts) {
                    $statuts->where('r.statut', 'en_attente')
                        ->orWhere(function ($confirmee) {
                            $confirmee
                                ->whereIn('r.statut', ['confirmee', 'terminee'])
                                ->whereDate('r.date_fin', '>=', now()->toDateString());
                        });
                })
                ->exists();

            if ($reservationActive) {
                return null;
            }

            $livraisonAller = $data['mode_recuperation'] === 'livraison';
            $livraisonRetour = $data['mode_retour'] === 'livraison';

            if (($livraisonAller || $livraisonRetour) && !(bool) $annonce->livraison_possible) {
                throw ValidationException::withMessages([
                    'mode_recuperation' => ['La livraison n’est pas proposée pour cette annonce.'],
                ]);
            }

            $jours = (int) CarbonImmutable::parse($data['date_debut'], 'UTC')
                ->diffInDays(CarbonImmutable::parse($data['date_fin'], 'UTC')) + 1;
            $prixTotal = $jours * (float) $annonce->prix_par_jour * $quantite;
            $fraisLivraison = ((int) $livraisonAller + (int) $livraisonRetour)
                * (float) $annonce->frais_livraison;
            $caution = (float) $objet->caution * $quantite;

            $reservationId = DB::table('reservations')->insertGetId([
                'annonce_id' => $annonce->id,
                'client_id' => $client->id,
                'quantite' => $quantite,
                'date_debut' => $data['date_debut'],
                'date_fin' => $data['date_fin'],
                'prix_total' => $prixTotal,
                'livraison_aller' => $livraisonAller ? 1 : 0,
                'livraison_retour' => $livraisonRetour ? 1 : 0,
                'adresse_livraison' => $data['adresse_livraison'] ?? null,
                'frais_livraison' => $fraisLivraison,
                'caution_montant' => $caution,
                'statut' => 'en_attente',
                'created_at' => now(),
            ]);

            DB::table('notifications')->insert([
                'utilisateur_id' => $objet->partenaire_id,
                'type' => 'demande_reservation',
                'annonce_id' => $annonce->id,
                'reservation_id' => $reservationId,
                'message' => 'Vous avez reçu une nouvelle demande de réservation.',
                'lu' => 0,
                'created_at' => now(),
            ]);

            return [
                'id' => $reservationId,
                'prix_total' => $prixTotal,
                'frais_livraison' => $fraisLivraison,
                'caution_montant' => $caution,
            ];
        });

        if ($reservation === null) {
            return response()->json([
                'message' => 'Cet objet a déjà une demande en attente ou une réservation en cours.',
            ], 409);
        }

        return response()->json([
            'message' => 'Votre demande de réservation a bien été envoyée.',
            'reservation' => [
                'reservation_id' => $reservation['id'],
                'statut' => 'en_attente',
                'prix_total' => $reservation['prix_total'],
                'frais_livraison' => $reservation['frais_livraison'],
                'caution_montant' => $reservation['caution_montant'],
            ],
        ], 201);
    }

    public function annuler(Request $request, int $id)
    {
        $client = $request->user();
        abort_if(!$client->hasActiveRole('client'), 403, 'Cette action est réservée aux clients.');

        $annulationReussie = DB::transaction(function () use ($client, $id) {
            $reservation = DB::table('reservations as r')
                ->join('annonces as a', 'a.id', '=', 'r.annonce_id')
                ->join('objets as o', 'o.id', '=', 'a.objet_id')
                ->where('r.id', $id)
                ->where('r.client_id', $client->id)
                ->lockForUpdate()
                ->first([
                    'r.id',
                    'r.annonce_id',
                    'r.statut',
                    'o.partenaire_id',
                ]);

            abort_if(!$reservation, 404, 'Réservation introuvable.');

            if ($reservation->statut !== 'en_attente') {
                return false;
            }

            DB::table('reservations')
                ->where('id', $reservation->id)
                ->where('statut', 'en_attente')
                ->update(['statut' => 'annulee']);

            DB::table('annulations')->insert([
                'reservation_id' => $reservation->id,
                'motif' => 'autre',
                'commentaire' => 'Annulée par le client.',
            ]);

            DB::table('notifications')
                ->where('utilisateur_id', $reservation->partenaire_id)
                ->where('reservation_id', $reservation->id)
                ->where('type', 'demande_reservation')
                ->delete();

            DB::table('notifications')->insert([
                'utilisateur_id' => $reservation->partenaire_id,
                'type' => 'annulation',
                'annonce_id' => $reservation->annonce_id,
                'reservation_id' => $reservation->id,
                'message' => "Le client a annulé la demande de réservation RES-{$reservation->id}.",
                'lu' => 0,
                'created_at' => now(),
            ]);

            return true;
        });

        if (!$annulationReussie) {
            return response()->json([
                'message' => 'Seules les réservations en attente peuvent être annulées.',
            ], 409);
        }

        return response()->json([
            'message' => 'La réservation a bien été annulée.',
            'reservation' => [
                'id' => $id,
                'statut' => 'annulee',
            ],
        ]);
    }
}
