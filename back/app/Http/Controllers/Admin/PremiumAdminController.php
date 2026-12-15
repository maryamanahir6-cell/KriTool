<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
class PremiumAdminController extends Controller
{
    // Vérifier que l'utilisateur connecté est administrateur
    private function adminConnecte(Request $request)
    {
        $admin = $request->user();

        abort_if(!$admin || $admin->role !== 'admin', 403, 
            'Accès réservé aux administrateurs.'
        );

        return $admin;
    }
    //lister les demande premium
     public function listerDemandesPremium(Request $request)
    {
        $this->adminConnecte($request);

        $request->validate([
            'statut_demande' => [
                'nullable',
                Rule::in(['en_attente', 'acceptee', 'refusee'])
            ],
            'statut_paiement' => [
                'nullable',
                Rule::in(['en_attente', 'autorise', 'confirme', 'echoue', 'annule'])
            ]
        ]);
        $query = DB::table('demandes_premium as d')
            ->join('utilisateurs as u', 'u.id', '=', 'd.partenaire_id')
            ->join('annonces as a', 'a.id', '=', 'd.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('forfaits_premium as f', 'f.id', '=', 'd.forfait_id')
            ->select(
                'd.id',
                'd.reference',
                'd.montant',
                'd.statut_demande',
                'd.statut_paiement',
                'd.date_demande',
                'd.date_traitement',
                'u.id as partenaire_id',
                'u.nom as partenaire_nom',
                'u.prenom as partenaire_prenom',
                'u.email as partenaire_email',
                'a.id as annonce_id',
                'o.photo as annonce_photo',
                'a.ville',
                'f.id as forfait_id',
                'f.duree_semaines',
                'f.prix as prix_forfait'
            );

        if ($request->filled('statut_demande')) {
            $query->where('d.statut_demande', $request->statut_demande);
        }

        if ($request->filled('statut_paiement')) {
            $query->where('d.statut_paiement', $request->statut_paiement);
        }

        $demandes = $query
            ->orderByDesc('d.date_demande')
            ->paginate(15);

        return response()->json($demandes);
    }
    //afficher les detaille d'une demande
     public function afficherDemandePremium(Request $request, $id)
    {
        $this->adminConnecte($request);

        $demande = DB::table('demandes_premium as d')
            ->join('utilisateurs as u', 'u.id', '=', 'd.partenaire_id')
            ->join('annonces as a', 'a.id', '=', 'd.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('forfaits_premium as f', 'f.id', '=', 'd.forfait_id')
            ->where('d.id', $id)
            ->select(
                'd.*',
                'u.nom as partenaire_nom',
                'u.prenom as partenaire_prenom',
                'u.email as partenaire_email',
                'u.telephone as partenaire_telephone',
                'a.id as annonce_id',
                'a.ville',
                'a.prix_par_jour',
                'a.premium_debut',
                'a.premium_fin',
                'o.nom as objet_nom',
                'o.photo as annonce_photo',
                'f.duree_semaines',
                'f.prix as prix_forfait'
            )
            ->first();

        if (!$demande) {
            return response()->json([
                'message' => 'Demande Premium introuvable.'
            ], 404);
        }

        return response()->json([
            'demande' => $demande
        ]);
    }
//accepter demande premium 
 // Accepter une demande Premium
public function accepterDemandePremium(Request $request, $id)
{
    $this->adminConnecte($request);

    $resultat = DB::transaction(function () use ($id) {

        $demande = DB::table('demandes_premium')
            ->where('id', $id)
            ->lockForUpdate()
            ->first();

        if (!$demande) {
            return ['erreur' => 'Demande Premium introuvable.', 'code' => 404];
        }

        if ($demande->statut_demande !== 'en_attente') {
            return [
                'erreur' => 'Cette demande a déjà été traitée.',
                'code' => 422
            ];
        }

        // 1. Modifier le statut de la demande
        DB::table('demandes_premium')
            ->where('id', $id)
            ->update([
                'statut_demande' => 'acceptee',
                'date_traitement' => now(),
                'updated_at' => now()
            ]);

        // 2. Envoyer une notification au partenaire
        DB::table('notifications')->insert([
            'utilisateur_id' => $demande->partenaire_id,
            'type' => 'premium',
            'reservation_id' => null,
            'annonce_id' => $demande->annonce_id,
            'reclamation_id' => null,
            'message' => 'Votre demande Premium a été acceptée. Vous pouvez maintenant procéder au paiement.',
            'lu' => 0,
            'created_at' => now(),
        ]);

        return ['succes' => true];
    });

    if (isset($resultat['erreur'])) {
        return response()->json([
            'message' => $resultat['erreur']
        ], $resultat['code']);
    }

    return response()->json([
        'message' => 'La demande Premium a été acceptée.',
        'statut_demande' => 'acceptee',
        'statut_paiement' => 'en_attente'
    ]);
}
//
// Refuser une demande Premium
public function refuserDemandePremium(Request $request, $id)
{
    $this->adminConnecte($request);

    $data = $request->validate([
        'motif_refus' => 'required|string|max:500'
    ]);

    $resultat = DB::transaction(function () use ($id, $data) {

        $demande = DB::table('demandes_premium')
            ->where('id', $id)
            ->lockForUpdate()
            ->first();

        if (!$demande) {
            return ['erreur' => 'Demande Premium introuvable.', 'code' => 404];
        }

        if ($demande->statut_demande !== 'en_attente') {
            return [
                'erreur' => 'Cette demande a déjà été traitée.',
                'code' => 422
            ];
        }

        // 1. Modifier le statut de la demande
        DB::table('demandes_premium')
            ->where('id', $id)
            ->update([
                'statut_demande' => 'refusee',
                 'statut_paiement' => 'annule',
                'motif_refus' => $data['motif_refus'],
                'date_traitement' => now(),
                'updated_at' => now()
            ]);

        // 2. Envoyer une notification au partenaire
        DB::table('notifications')->insert([
            'utilisateur_id' => $demande->partenaire_id,
            'type' => 'premium',
            'reservation_id' => null,
            'annonce_id' => $demande->annonce_id,
            'reclamation_id' => null,
            'message' => 'Votre demande Premium a été refusée. Motif : ' . $data['motif_refus'],
            'lu' => 0,
            'created_at' => now(),
        ]);

        return ['succes' => true];
    });

    if (isset($resultat['erreur'])) {
        return response()->json([
            'message' => $resultat['erreur']
        ], $resultat['code']);
    }

    return response()->json([
        'message' => 'La demande Premium a été refusée.',
        'statut_demande' => 'refusee'
    ]);
}
}