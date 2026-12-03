<?php
namespace App\Http\Controllers;

use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CalendrierRetourController extends Controller
{
    // GET /api/client/calendrier-retours?mois=2026-12  (route protégée par auth:sanctum)
    // Renvoie les retours prévus (date_fin) du client connecté pour le mois demandé,
    // uniquement pour les réservations déjà confirmées par le partenaire.
    // Le front met un cercle orange sur chaque date qui a au moins un retour.
    public function index(Request $request)
    {
        $data = $request->validate([
            'mois' => ['nullable', 'date_format:Y-m'],
        ]);

        $mois  = $data['mois'] ?? now()->format('Y-m');
        $debut = Carbon::createFromFormat('!Y-m-d', $mois . '-01')->startOfMonth();
        $fin   = $debut->copy()->endOfMonth();

        $retours = DB::table('reservations')
            ->join('annonces', 'annonces.id', '=', 'reservations.annonce_id')
            ->join('objets', 'objets.id', '=', 'annonces.objet_id')
            ->join('utilisateurs as partenaires', 'partenaires.id', '=', 'objets.partenaire_id')
            ->where('reservations.client_id', $request->user()->id)
            ->where('reservations.statut', 'confirmee')
            ->whereBetween('reservations.date_fin', [$debut->toDateString(), $fin->toDateString()])
            ->orderBy('reservations.date_fin')
            ->get([
                'reservations.id',
                'reservations.date_fin',
                'reservations.statut',
                'objets.nom as tool_name',
                'objets.photo',
                'objets.marque',
                'objets.modele',
                'partenaires.prenom as partner_first_name',
                'partenaires.nom as partner_last_name',
            ])
            ->map(function ($r) {
                $toolName = trim(($r->marque ?? '') . ' ' . ($r->modele ?? '')) ?: $r->tool_name;

                return [
                    'id'         => 'rent-' . $r->id,
                    'toolName'   => $toolName,
                    'ownerName'  => trim($r->partner_first_name . ' ' . $r->partner_last_name),
                    'returnDate' => $r->date_fin,
                    'status'     => $r->statut,
                    'imageUrl'   => $r->photo ? '/storage/objets/' . $r->photo : null,
                ];
            })
            ->values();

        return response()->json([
            'mois'    => $mois,
            'total'   => $retours->count(),
            'retours' => $retours,
        ]);
    }
}
