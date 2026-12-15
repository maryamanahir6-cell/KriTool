<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * Tâche 21 – Réclamations (client + partenaire, confidentielles).
 *
 * - Une réclamation est liée à UNE réservation ; l'auteur doit en être l'une des
 *   deux parties (client ou partenaire propriétaire de l'objet). La cible est
 *   automatiquement l'autre partie.
 * - Elle est envoyée à l'administrateur (notification) ; la cible n'en voit jamais
 *   le contenu, seulement qu'une réclamation existe sur la réservation.
 * - La pièce jointe (preuve) est stockée sur le disque PRIVÉ, jamais en public.
 */
class ReclamationController extends Controller
{
    /** Valeurs de l'enum `reclamations.type` => libellé. */
    public const TYPES = [
        'objet_endommage'    => 'Objet endommagé',
        'objet_non_conforme' => 'Objet non conforme',
        'retard'             => 'Retard',
        'non_livraison'      => 'Livraison non effectuée',
        'objet_non_rendu'    => 'Objet non rendu',
        'comportement'       => 'Comportement',
        'paiement'           => 'Paiement ou caution',
        'autre'              => 'Autre',
    ];

    /** Une demande en attente ou refusée n'a pas de relation à contester. */
    private const STATUTS_RESERVATION = ['confirmee', 'terminee', 'annulee'];

    private const SEUIL_PAR_DEFAUT = 5; // cahier des charges : suspension à 5

    // ------------------------------------------------------------------ utilitaires

    private function utilisateurConnecte(Request $request)
    {
        $user = $request->user();

        abort_if(!$user, 401, 'Authentification requise.');
        abort_if($user->statut_compte === 'suspendu', 403, 'Votre compte est suspendu.');

        return $user;
    }

    private function admin(Request $request)
    {
        $user = $request->user();
        abort_if(!$user || $user->role !== 'admin', 403, 'Réservé à l’administrateur.');

        return $user;
    }

    private function seuilSuspension(): int
    {
        $valeur = DB::table('parametres')->where('cle', 'seuil_suspension')->value('valeur');

        return ctype_digit((string) $valeur) && (int) $valeur > 0
            ? (int) $valeur
            : self::SEUIL_PAR_DEFAUT;
    }

    private function requeteReservations()
    {
        return DB::table('reservations as r')
            ->join('annonces as a', 'r.annonce_id', '=', 'a.id')
            ->join('objets as o', 'a.objet_id', '=', 'o.id')
            ->join('utilisateurs as c', 'r.client_id', '=', 'c.id')
            ->join('utilisateurs as p', 'o.partenaire_id', '=', 'p.id');
    }

    private function formater(object $r): array
    {
        return [
            'id'                    => (int) $r->id,
            'reference'             => 'REC-' . $r->id,
            'reservation_id'        => (int) $r->reservation_id,
            'reservation_reference' => 'RES-' . $r->reservation_id,
            'objet_nom'             => $r->objet_nom,
            'type'                  => $r->type,
            'type_libelle'          => self::TYPES[$r->type] ?? $r->type,
            'sujet'                 => $r->sujet,
            'description'           => $r->description,
            'a_piece_jointe'        => $r->piece_jointe !== null,
            'statut'                => $r->statut,
            'cible_surnom'          => $r->cible_surnom,
            'created_at'            => $r->created_at,
            'resolue_at'            => $r->resolue_at,
        ];
    }

    private function requeteReclamations()
    {
        return DB::table('reclamations as rc')
            ->join('reservations as r', 'rc.reservation_id', '=', 'r.id')
            ->join('annonces as a', 'r.annonce_id', '=', 'a.id')
            ->join('objets as o', 'a.objet_id', '=', 'o.id')
            ->join('utilisateurs as cible', 'rc.cible_id', '=', 'cible.id')
            ->select('rc.*', 'o.nom as objet_nom', 'cible.surnom as cible_surnom');
    }

    private function notifier(int $utilisateurId, string $type, string $message, int $reservationId, ?int $reclamationId): void
    {
        DB::table('notifications')->insert([
            'utilisateur_id' => $utilisateurId,
            'type'           => $type,
            'reservation_id' => $reservationId,
            'reclamation_id' => $reclamationId,
            'message'        => mb_substr($message, 0, 255),
            'lu'             => 0,
            'created_at'     => now(),
        ]);
    }

    // ------------------------------------------------------------------ endpoints

    /** GET /api/reclamations/reservations – dossiers pour lesquels je peux encore réclamer. */
    public function reservationsReclamables(Request $request)
    {
        $user = $this->utilisateurConnecte($request);

        $lignes = $this->requeteReservations()
            ->where(function ($q) use ($user) {
                $q->where('r.client_id', $user->id)->orWhere('o.partenaire_id', $user->id);
            })
            ->whereIn('r.statut', self::STATUTS_RESERVATION)
            ->whereNotExists(function ($q) use ($user) {
                $q->select(DB::raw(1))->from('reclamations as x')
                    ->whereColumn('x.reservation_id', 'r.id')
                    ->where('x.auteur_id', $user->id);
            })
            ->select(
                'r.id', 'r.statut', 'r.date_debut', 'r.date_fin', 'r.client_id',
                'o.nom as objet_nom', 'c.surnom as client_surnom', 'p.surnom as partenaire_surnom'
            )
            ->orderByDesc('r.date_debut')
            ->get()
            ->map(function ($r) use ($user) {
                $estClient = (int) $r->client_id === (int) $user->id;

                return [
                    'id'                => (int) $r->id,
                    'reference'         => 'RES-' . $r->id,
                    'objet_nom'         => $r->objet_nom,
                    'statut'            => $r->statut,
                    'date_debut'        => $r->date_debut,
                    'date_fin'          => $r->date_fin,
                    'mon_role'          => $estClient ? 'client' : 'partenaire',
                    'autre_partie'      => $estClient ? $r->partenaire_surnom : $r->client_surnom,
                ];
            });

        return response()->json($lignes);
    }

    private function filtrerEspace($requete, Request $request): void
    {
        $donnees = $request->validate(['espace' => 'sometimes|required|in:client,partenaire']);
        $espace = $donnees['espace'] ?? null;

        if ($espace !== null) {
            $user = $request->user();
            abort_unless($user->hasActiveRole($espace), 403);
            $requete->where($espace === 'client' ? 'r.client_id' : 'o.partenaire_id', $user->id);

            if ($espace === 'partenaire') {
                $requete->where('r.client_id', '!=', $user->id);
            }
        }
    }

    /** GET /api/reclamations – mes réclamations (suivi). ?statut=en_cours|resolue */
    public function index(Request $request)
    {
        $user = $this->utilisateurConnecte($request);

        $request->validate(['statut' => ['nullable', Rule::in(['en_cours', 'resolue'])]]);

        $requete = $this->requeteReclamations()->where('rc.auteur_id', $user->id);
        $this->filtrerEspace($requete, $request);
        if ($request->filled('statut')) {
            $requete->where('rc.statut', $request->query('statut'));
        }

        return response()->json(
            $requete->orderByDesc('rc.created_at')->orderByDesc('rc.id')->get()
                ->map(fn ($r) => $this->formater($r))->values()
        );
    }

    /** POST /api/reclamations – déposer une réclamation (multipart/form-data). */
    public function store(Request $request)
    {
        $user = $this->utilisateurConnecte($request);

        $d = $request->validate([
            'reservation_id' => 'required|integer|min:1',
            'type'           => ['required', Rule::in(array_keys(self::TYPES))],
            'sujet'          => 'required|string|min:3|max:150',
            'description'    => 'required|string|min:20|max:2000',
            'piece_jointe'   => 'nullable|file|mimes:jpg,jpeg,png,pdf|max:5120',
        ], [
            'reservation_id.required' => 'Choisissez la réservation concernée.',
            'type.required'           => 'Choisissez le type de réclamation.',
            'type.in'                 => 'Ce type de réclamation n’existe pas.',
            'sujet.required'          => 'Indiquez le sujet de la réclamation.',
            'sujet.min'               => 'Le sujet doit contenir au moins 3 caractères.',
            'sujet.max'               => 'Le sujet ne doit pas dépasser 150 caractères.',
            'description.required'    => 'Décrivez le problème rencontré.',
            'description.min'         => 'La description doit être détaillée (20 caractères minimum).',
            'description.max'         => 'La description ne doit pas dépasser 2000 caractères.',
            'piece_jointe.mimes'      => 'La pièce jointe doit être au format JPG, PNG ou PDF.',
            'piece_jointe.max'        => 'La pièce jointe doit faire 5 Mo maximum.',
            'piece_jointe.uploaded'   => 'La pièce jointe n’a pas pu être envoyée (5 Mo maximum).',
        ]);

        $fichier = $request->file('piece_jointe');
        $cheminFichier = null;

        try {
            $reclamationId = DB::transaction(function () use ($d, $user, $fichier, &$cheminFichier) {
                // Verrou sur la réservation : deux envois simultanés ne peuvent pas créer de doublon.
                DB::table('reservations')->where('id', $d['reservation_id'])->lockForUpdate()->first();

                $res = $this->requeteReservations()
                    ->where('r.id', $d['reservation_id'])
                    ->select('r.id', 'r.client_id', 'r.statut', 'o.partenaire_id')
                    ->first();

                $estClient = $res && (int) $res->client_id === (int) $user->id;
                $estPartenaire = $res && (int) $res->partenaire_id === (int) $user->id;

                // 404 et non 403 : on ne révèle pas l'existence d'une réservation étrangère.
                abort_if(!$estClient && !$estPartenaire, 404, 'Réservation introuvable.');
                abort_if(
                    !in_array($res->statut, self::STATUTS_RESERVATION, true),
                    422,
                    'Une réclamation n’est possible que pour une réservation confirmée, terminée ou annulée.'
                );

                $dejaDeposee = DB::table('reclamations')
                    ->where('reservation_id', $res->id)
                    ->where('auteur_id', $user->id)
                    ->exists();
                abort_if($dejaDeposee, 422, 'Vous avez déjà déposé une réclamation pour cette réservation.');

                $id = DB::table('reclamations')->insertGetId([
                    'reservation_id' => $res->id,
                    'auteur_id'      => $user->id,
                    'cible_id'       => $estClient ? $res->partenaire_id : $res->client_id,
                    'type'           => $d['type'],
                    'sujet'          => trim($d['sujet']),
                    'description'    => trim($d['description']),
                    'statut'         => 'en_cours',
                    'created_at'     => now(),
                ]);

                if ($fichier) {
                    $cheminFichier = $fichier->store("reclamations/{$id}", 'local'); // disque PRIVÉ
                    DB::table('reclamations')->where('id', $id)->update(['piece_jointe' => $cheminFichier]);
                }

                return $id;
            });
        } catch (\Throwable $e) {
            if ($cheminFichier) {
                Storage::disk('local')->delete($cheminFichier);
            }
            throw $e;
        }

        $this->avertirApresDepot($reclamationId);

        $reclamation = $this->requeteReclamations()->where('rc.id', $reclamationId)->first();

        return response()->json([
            'message'     => 'Réclamation transmise à l’administrateur.',
            'reclamation' => $this->formater($reclamation),
        ], 201);
    }

    /** Notifier les administrateurs qu'une réclamation attend une décision. */
    private function avertirApresDepot(int $reclamationId): void
    {
        $rc = DB::table('reclamations')->where('id', $reclamationId)->first();
        $reference = 'RES-' . $rc->reservation_id;

        $admins = DB::table('utilisateurs')
            ->where('role', 'admin')->where('statut_compte', 'actif')->pluck('id');

        foreach ($admins as $adminId) {
            $this->notifier($adminId, 'reclamation',
                "Nouvelle réclamation déposée à examiner ({$reference}).", $rc->reservation_id, $rc->id);
        }

    }

    /** GET /api/admin/reclamations – dossiers visibles par les administrateurs. */
    public function adminIndex(Request $request)
    {
        $this->admin($request);

        $filtres = $request->validate([
            'statut' => ['nullable', Rule::in(['en_cours', 'resolue'])],
            'decision' => ['nullable', Rule::in(['acceptee', 'refusee'])],
            'q' => 'nullable|string|max:150',
            'per_page' => 'nullable|integer|min:1|max:50',
            'page' => 'nullable|integer|min:1',
        ]);

        $requete = DB::table('reclamations as rc')
            ->join('reservations as r', 'rc.reservation_id', '=', 'r.id')
            ->join('annonces as a', 'r.annonce_id', '=', 'a.id')
            ->join('objets as o', 'a.objet_id', '=', 'o.id')
            ->join('utilisateurs as auteur', 'rc.auteur_id', '=', 'auteur.id')
            ->join('utilisateurs as cible', 'rc.cible_id', '=', 'cible.id')
            ->select(
                'rc.*',
                'o.nom as objet_nom',
                'auteur.surnom as auteur_surnom',
                'auteur.email as auteur_email',
                'cible.surnom as cible_surnom',
                'cible.email as cible_email',
                'cible.role as cible_role'
            );

        if (!empty($filtres['statut'])) {
            $requete->where('rc.statut', $filtres['statut']);
        }
        if (!empty($filtres['decision'])) {
            $requete->where('rc.decision', $filtres['decision']);
        }
        if (!empty($filtres['q'])) {
            $terme = trim($filtres['q']);
            $requete->where(function ($q) use ($terme) {
                $motif = '%' . $terme . '%';
                $q->where('rc.sujet', 'like', $motif)
                    ->orWhere('auteur.surnom', 'like', $motif)
                    ->orWhere('auteur.email', 'like', $motif)
                    ->orWhere('cible.surnom', 'like', $motif)
                    ->orWhere('cible.email', 'like', $motif);

                if (preg_match('/^(?:REC|RES)-?(\d+)$/i', $terme, $reference)) {
                    $q->orWhere('rc.id', (int) $reference[1])
                        ->orWhere('r.id', (int) $reference[1]);
                }
            });
        }

        $page = $requete
            ->orderByRaw("CASE WHEN rc.statut = 'en_cours' THEN 0 ELSE 1 END")
            ->orderByDesc('rc.created_at')
            ->orderByDesc('rc.id')
            ->paginate((int) ($filtres['per_page'] ?? 20))
            ->appends($request->query())
            ->through(function ($r) {
                return array_merge($this->formater($r), [
                    'decision'      => $r->decision,
                    'auteur_surnom' => $r->auteur_surnom,
                    'auteur_email'  => $r->auteur_email,
                    'cible_email'   => $r->cible_email,
                    'cible_role'    => $r->cible_role,
                ]);
            });

        return response()->json($page);
    }

    /** PATCH /api/admin/reclamations/{id}/decision – décider si le dossier compte. */
    public function decider(Request $request, int $id)
    {
        $this->admin($request);
        $data = $request->validate([
            'decision' => ['required', Rule::in(['acceptee', 'refusee'])],
        ]);

        $resultat = DB::transaction(function () use ($id, $data) {
            $reclamation = DB::table('reclamations')->where('id', $id)->lockForUpdate()->first();
            abort_if(!$reclamation, 404, 'Réclamation introuvable.');
            abort_if(
                $reclamation->statut !== 'en_cours' || $reclamation->decision !== null,
                409,
                'Cette réclamation a déjà été traitée.'
            );

            $compte = DB::table('utilisateurs')
                ->where('id', $reclamation->cible_id)
                ->lockForUpdate()
                ->first();
            abort_if(!$compte, 404, 'Compte concerné introuvable.');

            DB::table('reclamations')->where('id', $id)->update([
                'decision'   => $data['decision'],
                'statut'     => 'resolue',
                'resolue_at' => now(),
            ]);

            $nombreAcceptees = DB::table('reclamations')
                ->where('cible_id', $reclamation->cible_id)
                ->where('decision', 'acceptee')
                ->count();
            $suspenduMaintenant = $data['decision'] === 'acceptee'
                && $nombreAcceptees >= $this->seuilSuspension()
                && $compte->statut_compte !== 'suspendu';

            if ($suspenduMaintenant) {
                DB::table('utilisateurs')->where('id', $compte->id)->update([
                    'statut_compte'    => 'suspendu',
                    'motif_suspension' => 'Seuil de réclamations acceptées atteint.',
                    'date_suspension'  => now(),
                ]);

                $this->notifier(
                    (int) $compte->id,
                    'compte',
                    'Votre compte a été suspendu après avoir atteint le seuil de réclamations acceptées.',
                    (int) $reclamation->reservation_id,
                    $id
                );

                $admins = DB::table('utilisateurs')
                    ->where('role', 'admin')
                    ->where('statut_compte', 'actif')
                    ->pluck('id');
                foreach ($admins as $adminId) {
                    $this->notifier(
                        (int) $adminId,
                        'compte',
                        "Le compte {$compte->surnom} a été suspendu après {$nombreAcceptees} réclamations acceptées.",
                        (int) $reclamation->reservation_id,
                        $id
                    );
                }
            }

            $this->notifier(
                (int) $reclamation->auteur_id,
                'reclamation',
                "Votre réclamation REC-{$id} a été traitée.",
                (int) $reclamation->reservation_id,
                $id
            );

            return [
                'nombre_acceptees' => (int) $nombreAcceptees,
                'statut_compte' => $suspenduMaintenant ? 'suspendu' : $compte->statut_compte,
                'suspendu_maintenant' => $suspenduMaintenant,
            ];
        });

        return response()->json([
            'message' => 'La réclamation a été traitée.',
            'statut' => 'resolue',
            'decision' => $data['decision'],
            ...$resultat,
        ]);
    }

    /** PATCH /api/admin/comptes/{id}/reactiver – réactiver un compte suspendu. */
    public function reactiverCompte(Request $request, int $id)
    {
        $this->admin($request);

        $compte = DB::table('utilisateurs')->where('id', $id)->first();
        abort_if(!$compte, 404, 'Compte introuvable.');

        DB::table('utilisateurs')->where('id', $id)->update([
            'statut_compte'    => 'actif',
            'motif_suspension' => null,
            'date_suspension'  => null,
        ]);

        return response()->json([
            'message' => 'Le compte a été réactivé.',
            'statut_compte' => 'actif',
        ]);
    }

    /** GET /api/reclamations/{id} – auteur ou administrateur uniquement. */
    public function show(Request $request, int $id)
    {
        $user = $this->utilisateurConnecte($request);

        $requete = $this->requeteReclamations()->where('rc.id', $id);
        $this->filtrerEspace($requete, $request);
        $r = $requete->first();
        abort_if(!$r || ((int) $r->auteur_id !== (int) $user->id && $user->role !== 'admin'), 404, 'Réclamation introuvable.');

        return response()->json($this->formater($r));
    }

    /** GET /api/reclamations/{id}/piece-jointe – téléchargement protégé. */
    public function pieceJointe(Request $request, int $id)
    {
        $user = $this->utilisateurConnecte($request);

        $r = DB::table('reclamations')->where('id', $id)->first();
        abort_if(!$r || ((int) $r->auteur_id !== (int) $user->id && $user->role !== 'admin'), 404, 'Réclamation introuvable.');
        abort_if(!$r->piece_jointe || !Storage::disk('local')->exists($r->piece_jointe), 404, 'Aucune pièce jointe.');

        $extension = pathinfo($r->piece_jointe, PATHINFO_EXTENSION);

        return Storage::disk('local')->download(
            $r->piece_jointe,
            'REC-' . $r->id . '-preuve.' . $extension,
            ['X-Content-Type-Options' => 'nosniff']
        );
    }

    /** GET /api/admin/reclamations/comptes – compteur de réclamations REÇUES par compte. */
    public function compteurs(Request $request)
    {
        $this->admin($request);

        $seuil = $this->seuilSuspension();

        $comptes = DB::table('reclamations as rc')
            ->join('utilisateurs as u', 'rc.cible_id', '=', 'u.id')
            ->whereExists(function ($query) {
                $query->select(DB::raw(1))
                    ->from('reclamations as reclamation_acceptee')
                    ->whereColumn('reclamation_acceptee.cible_id', 'u.id')
                    ->where('reclamation_acceptee.decision', 'acceptee');
            })
            ->groupBy('u.id', 'u.surnom', 'u.email', 'u.ville', 'u.role', 'u.statut_compte')
            ->select(
                'u.id', 'u.surnom', 'u.email', 'u.ville', 'u.role', 'u.statut_compte',
                DB::raw("SUM(CASE WHEN rc.decision = 'acceptee' THEN 1 ELSE 0 END) as nombre"),
                DB::raw("SUM(CASE WHEN rc.statut = 'en_cours' THEN 1 ELSE 0 END) as en_cours"),
                DB::raw('MAX(rc.created_at) as derniere_reclamation'),
                DB::raw("(SELECT r2.sujet FROM reclamations as r2 WHERE r2.cible_id = u.id AND r2.decision = 'acceptee' ORDER BY r2.created_at DESC, r2.id DESC LIMIT 1) as dernier_motif")
            )
            ->orderByDesc('nombre')->orderBy('u.surnom')
            ->get()
            ->map(fn ($c) => [
                'compte_id'            => (int) $c->id,
                'surnom'               => $c->surnom,
                'email'                => $c->email,
                'ville'                => $c->ville,
                'role'                 => $c->role,
                'statut_compte'        => $c->statut_compte,
                'nombre'               => (int) $c->nombre,
                'en_cours'             => (int) $c->en_cours,
                'derniere_reclamation' => $c->derniere_reclamation,
                'dernier_motif'        => $c->dernier_motif,
                'seuil_atteint'        => (int) $c->nombre >= $seuil,
            ])->values();

        return response()->json([
            'seuil_suspension'      => $seuil,
            'total_en_cours'        => DB::table('reclamations')->where('statut', 'en_cours')->count(),
            'comptes'               => $comptes,
        ]);
    }
}
