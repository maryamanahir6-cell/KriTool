<?php
namespace App\Http\Controllers\Partenaire;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class PremiumController extends Controller
{
    // 1. Vérifier que le partenaire est connecté et non suspendu
    private function partenaireConnecte(Request $request)
    {
        $user = $request->user();

        abort_if(!$user || $user->role !== 'partenaire', 403,
            'Réservé aux partenaires.');

        abort_if($user->statut_compte === 'suspendu', 403,
            'Votre compte est suspendu.');

        return $user;
    }

    // 2. Récupérer une annonce et vérifier qu'elle appartient au partenaire
    private function annonceDuPartenaire(
        int $id,
        int $partenaireId,
        bool $verrou = false
    ): object {
        $requete = DB::table('annonces as a')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->where('a.id', $id)
            ->select([
                'a.id as annonce_id',
                'a.statut',
                'a.premium_debut',
                'a.premium_fin',
                'o.nom',
                'o.partenaire_id',
            ]);

        if ($verrou) {
            $requete->lockForUpdate();
        }

        $annonce = $requete->first();

        abort_if(!$annonce, 404, 'Annonce introuvable.');

        abort_if(
            (int) $annonce->partenaire_id !== $partenaireId,
            403,
            "Cette annonce ne vous appartient pas."
        );

        return $annonce;
    }

    // 3. Convertir une date en format YYYY-MM-DD
    private function dateOuNull($date): ?string
    {
        return $date ? substr((string) $date, 0, 10) : null;
    }

    // 4. Vérifier si le Premium est actuellement actif
    private function premiumActif(object $annonce): bool
    {
        return $annonce->premium_fin !== null
            && $this->dateOuNull($annonce->premium_fin)
                >= now()->toDateString();
    }

    // 5. Récupérer les forfaits Premium actifs
    private function forfaitsActifs()
    {
        return DB::table('forfaits_premium')
            ->where('actif', 1)
            ->orderBy('duree_semaines')
            ->get(['id', 'duree_semaines', 'prix'])
            ->map(fn ($f) => [
                'id' => (int) $f->id,
                'duree_semaines' => (int) $f->duree_semaines,
                'prix' => (float) $f->prix,
            ]);
    }

    // 6. Récupérer les informations des demandes Premium
    private function requeteDemandes()
    {
        return DB::table('demandes_premium as d')
            ->join('annonces as a', 'a.id', '=', 'd.annonce_id')
            ->join('objets as o', 'o.id', '=', 'a.objet_id')
            ->join('forfaits_premium as f', 'f.id', '=', 'd.forfait_id')
            ->select([
                'd.id',
                'd.reference',
                'd.annonce_id',
                'o.nom as annonce_nom',
                'd.forfait_id',
                'f.duree_semaines',
                'd.montant',
                'd.statut_demande',
                'd.statut_paiement',
                'd.date_demande',
                'd.date_traitement',
                'd.date_paiement',
                'd.motif_refus',
                'd.reference_paiement',
            ]);
    }

    // 7. Formater une demande avant de l'envoyer au frontend
    private function formaterDemande(object $d): array
    {
        return [
            'id' => (int) $d->id,
            'reference' => $d->reference,
            'annonce_id' => (int) $d->annonce_id,
            'annonce_nom' => $d->annonce_nom,
            'forfait_id' => (int) $d->forfait_id,
            'duree_semaines' => (int) $d->duree_semaines,
            'montant' => (float) $d->montant,
            'statut_demande' => $d->statut_demande,
            'statut_paiement' => $d->statut_paiement,
            'date_demande' => $d->date_demande,
            'date_traitement' => $d->date_traitement,
            'date_paiement' => $d->date_paiement,
            'motif_refus' => $d->motif_refus,
            'reference_paiement' => $d->reference_paiement,
        ];
    }

    // 8. Afficher les forfaits et les informations Premium d'une annonce
    // GET /api/partenaire/annonces/{id}/premium
    public function listerForfaitsPremium(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $annonce = $this->annonceDuPartenaire($id, $user->id);

        $forfaits = $this->forfaitsActifs();

        // Vérifier si une demande est déjà en attente
        $enCours = $this->requeteDemandes()
            ->where('d.annonce_id', $id)
            ->where('d.statut_demande', 'en_attente')
            ->first();

        $aPayer = $this->requeteDemandes()
    ->where('d.annonce_id', $id)
    ->where('d.partenaire_id', $user->id)
    ->where('d.statut_demande', 'acceptee')
    ->whereIn('d.statut_paiement', ['en_attente', 'autorise'])
    ->orderByDesc('d.id')
    ->first();

        return response()->json([
            'data' => [
                'annonce' => [
                    'annonce_id' => (int) $annonce->annonce_id,
                    'nom' => $annonce->nom,
                    'statut' => $annonce->statut,
                    'premium_actif' => $this->premiumActif($annonce),
                    'premium_debut' => $this->dateOuNull($annonce->premium_debut),
                    'premium_fin' => $this->dateOuNull($annonce->premium_fin),
                ],
                'forfaits' => $forfaits,
                'demande_en_cours' => $enCours
                    ? $this->formaterDemande($enCours)
                    : null,
                'demande_a_payer' => $aPayer
    ? $this->formaterDemande($aPayer)
    : null,
            ]
        ]);
    }

    // 9. Créer une demande Premium
    // POST /api/partenaire/annonces/{id}/premium
    public function creerDemandePremium(Request $request, int $id)
    {
        $user = $this->partenaireConnecte($request);

        $d = $request->validate([
            'forfait_id' => [
                'nullable',
                'integer',
                'required_without:duree_semaines',
                Rule::exists('forfaits_premium', 'id')->where('actif', 1),
            ],
            'duree_semaines' =>
                'nullable|integer|in:1,2,4|required_without:forfait_id',
            'reference_paiement' => 'nullable|string|max:100',
        ], [
            'forfait_id.exists' =>
                "Ce forfait n'existe pas ou n'est plus proposé.",
        ]);

        $demandeId = DB::transaction(function () use ($id, $user, $d) {

            // Vérifier l'appartenance et verrouiller l'annonce
            $this->annonceDuPartenaire($id, $user->id, true);

            // Empêcher plusieurs demandes en attente pour la même annonce
            $dejaEnAttente = DB::table('demandes_premium')
                ->where('annonce_id', $id)
                ->where('statut_demande', 'en_attente')
                ->exists();

            if ($dejaEnAttente) {
                return ['error' => 'DEMANDE_DEJA_EN_COURS'];
            }

            // Récupérer le forfait et son prix depuis la base de données
            $requeteForfait = DB::table('forfaits_premium')
                ->where('actif', 1);

            if (!empty($d['forfait_id'])) {
                $requeteForfait->where('id', $d['forfait_id']);
            } else {
                $requeteForfait->where(
                    'duree_semaines',
                    $d['duree_semaines']
                );
            }

            $forfait = $requeteForfait->first();

            if (!$forfait) {
                return ['error' => 'FORFAIT_INDISPONIBLE'];
            }

            // Enregistrer la demande
            return DB::table('demandes_premium')->insertGetId([
                'reference' => 'PREM-' . now()->format('Ymd')
                    . '-' . strtoupper(Str::random(6)),

                'annonce_id' => $id,
                'partenaire_id' => $user->id,
                'forfait_id' => $forfait->id,
                'montant' => $forfait->prix,

                'statut_demande' => 'en_attente',
                'statut_paiement' => 'en_attente',

                'date_demande' => now(),

                'reference_paiement' =>
                    $d['reference_paiement']
                    ?? 'SIM-' . strtoupper(Str::random(10)),
            ]);
        });

        if (is_array($demandeId)) {
            $status = $demandeId['error'] === 'DEMANDE_DEJA_EN_COURS'
                ? 409
                : 422;

            return response()->json([
                'code' => $demandeId['error'],
            ], $status);
        }

        $demande = $this->requeteDemandes()
            ->where('d.id', $demandeId)
            ->first();

        return response()->json([
            'message' => 'Demande Premium envoyée.',
            'data' => $this->formaterDemande($demande),
        ], 201);
    }
}
