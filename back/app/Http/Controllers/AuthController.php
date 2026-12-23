<?php
namespace App\Http\Controllers;
use App\Services\CodeParEmail;
use App\Models\Utilisateur;
use App\Services\Session2faClient;
use App\Services\Session2faPartenaire;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AuthController extends Controller {


public function inscription(Request $request){
$data=$request->validate([
    'nom'=>'required|string|max:80',
    'prenom'=>'required|string|max:80',
    'surnom'=>'required|string|max:50|unique:utilisateurs,surnom',
    'email'=>'required|string|max:150|unique:utilisateurs,email',
 'mot_de_passe'=>'required|string|min:8|confirmed',
    'telephone'=>'required|string|max:20',
    'adresse'=>'required|string|max:255',
    'ville'=>'required|string|max:80',
     'role'=>'required|in:client,partenaire',
]);
$data['mot_de_passe']=Hash::make($data['mot_de_passe']);
$data['double_auth_active']=true;
$data['roles']=[$data['role']];

$user=Utilisateur::create($data);

$horloge = $this->envoyerCode($user);
return response()->json(['message' => 'Un code de vérification a été envoyé par e-mail.',
    'email' => $user->email] + $horloge, 201);

}



public function connexion(Request $request){
    $data=$request->validate([ 'email'=>'required|email',
    'mot_de_passe'=>'required|string',]);

    $user=Utilisateur::where('email',$data['email'])->first();
    if(!$user || !Hash::check($data['mot_de_passe'],$user->mot_de_passe)){
        return response()->json(['message'=>'email ou mot de passe incorrect'],401);

    }

    if($user->statut_compte=='suspendu'){
         return response()->json(['message'=>'Votre compte est suspendu'],403);

    }
    return response()->json([
        'message' => 'Connexion réussie',
        'email' => $user->email,
        'token' => $user->createToken('auth')->plainTextToken,
    ]);
}

private function envoyerCode(Utilisateur $user): array
{
    [$code, $expiration] = CodeParEmail::generer($user->id);
    $secondes = CodeParEmail::DUREE_SECONDES;
    Mail::raw(
        "Bonjour {$user->prenom},\n\nVotre code de vérification KriTool est : {$code}.\nIl est valable {$secondes} secondes.",
        fn ($m) => $m->to($user->email)->subject('Votre code de vérification KriTool'),
    );

    return CodeParEmail::horloge($expiration);
}

public function verifierCode(Request $request)
{
    $data = $request->validate(['email' => 'required|email', 'code' => 'required|digits:6']);
    $user = Utilisateur::where('email', $data['email'])->first();
    $erreur = $user ? CodeParEmail::verifier($user->id, null, null, $data['code']) : ['code' => 'CODE_EXPIRE'];

    if ($erreur !== []) {
        $message = match ($erreur['code']) {
            'CODE_INCORRECT' => 'Code incorrect.',
            'CODE_TENTATIVES_MAX' => 'Trop de tentatives. Demandez un nouveau code.',
            default => 'Le code a expiré. Demandez un nouveau code.',
        };
        return response()->json($erreur + ['message' => $message], $erreur['code'] === 'CODE_TENTATIVES_MAX' ? 429 : 422);
    }

    if ($user->statut_compte === 'suspendu') {
        return response()->json(['message' => 'Votre compte est suspendu.'], 403);
    }
    
    $token = $user->createToken('auth');
    Cache::store('file')->put('connexion_2fa_session:' . $token->accessToken->id, true, now()->addHours(24));

    return response()->json([
        'message' => 'Connexion réussie',
        'token' => $token->plainTextToken,
        'utilisateur' => $user->only(['id', 'nom', 'prenom', 'surnom', 'email']),
    ]);
}

public function renvoyerCode(Request $request)
{
    $data = $request->validate(['email' => 'required|email']);
    $user = Utilisateur::where('email', $data['email'])->first();
    $horloge = $user && $user->statut_compte !== 'suspendu'
        ? $this->envoyerCode($user)
        : CodeParEmail::horloge(CodeParEmail::expiration());

    return response()->json(['message' => 'Un nouveau code a été envoyé.'] + $horloge);
}


public function deconnexion(Request $request){
    app(Session2faClient::class)->reinitialiser($request);
    app(Session2faPartenaire::class)->reinitialiser($request);
    $token = $request->user()->currentAccessToken();
    Cache::store('file')->forget('connexion_2fa_session:' . $token->id);
    $token->delete();
     return response()->json(['message'=>'Déconnecté']);

}


public function Profile(Request $request){
    $user = $request->user();
    return response()->json($user->only(['id','nom','prenom','surnom','email','telephone','adresse','ville','role']) + [
        'roles' => $user->workspaceRoles(),
    ]);
}

public function profilClient(Request $request)
{
    $user = $request->user();

    abort_unless(
        in_array('client', $user->workspaceRoles(), true),
        403,
        'Vous ne disposez pas de l’espace client.'
    );

    if (!$this->profilClientAutorise($request, $user)) {
        return response()->json(['code' => 'PROFIL_ACCES_EXPIRE'], 403);
    }

    return response()->json([
        'profil' => $this->profilClientPayload($user),
    ]);
}

public function modifierProfilClient(Request $request)
{
    $user = $request->user();

    abort_unless(
        in_array('client', $user->workspaceRoles(), true),
        403,
        'Vous ne disposez pas de l’espace client.'
    );

    if (!$this->profilClientAutorise($request, $user)) {
        return response()->json(['code' => 'PROFIL_ACCES_EXPIRE'], 403);
    }

    $data = $request->validate([
        'nom' => 'sometimes|required|string|max:80',
        'prenom' => 'sometimes|required|string|max:80',
        'surnom' => [
            'sometimes',
            'required',
            'string',
            'max:50',
            Rule::unique('utilisateurs', 'surnom')->ignore($user->id),
        ],
        'email' => [
            'sometimes',
            'required',
            'email',
            'max:150',
            Rule::unique('utilisateurs', 'email')->ignore($user->id),
        ],
        'telephone' => 'sometimes|nullable|string|max:20',
        'adresse' => 'sometimes|nullable|string|max:255',
        'ville' => 'sometimes|nullable|string|max:80',
    ]);

    $user->fill($data);
    $user->save();

    return response()->json([
        'message' => 'Profil client enregistré.',
        'profil' => $this->profilClientPayload($user),
    ]);
}

private function profilClientAutorise(Request $request, Utilisateur $user): bool
{
    $token = $request->header('X-Profil-Token');
    $tokenEnregistre = Cache::store('file')->get('profil_client_' . $user->id);

    return is_string($token)
        && is_string($tokenEnregistre)
        && hash_equals($tokenEnregistre, $token);
}

private function profilClientPayload(Utilisateur $user): array
{
    $avis = DB::table('evaluations as e')
        ->join('utilisateurs as partenaire', 'partenaire.id', '=', 'e.auteur_id')
        ->where('e.cible_id', $user->id)
        ->where('e.type_evaluation', 'partenaire_vers_client')
        ->where('e.visible', true)
        ->whereNotNull('e.note_personne')
        ->select(
            'e.id',
            'e.note_personne as note',
            'e.commentaire',
            'e.date_reponse',
            'partenaire.surnom as partenaire_surnom',
            'partenaire.nom as partenaire_nom',
            'partenaire.prenom as partenaire_prenom'
        )
        ->orderByDesc('e.date_reponse')
        ->get()
        ->map(fn ($avis) => [
            'id' => $avis->id,
            'note' => (int) $avis->note,
            'commentaire' => $avis->commentaire,
            'date_publication' => $avis->date_reponse,
            'partenaire' => trim($avis->partenaire_prenom . ' ' . $avis->partenaire_nom)
                ?: $avis->partenaire_surnom,
        ])
        ->values();

    $noteMoyenne = $avis->isNotEmpty()
        ? round($avis->avg('note'), 2)
        : null;

    return $user->only([
        'id',
        'nom',
        'prenom',
        'surnom',
        'email',
        'telephone',
        'adresse',
        'ville',
        'role',
        'statut_compte',
    ]) + [
        'roles' => $user->workspaceRoles(),
        'evaluation' => [
            'note_moyenne' => $noteMoyenne,
            'nombre_avis' => $avis->count(),
            'avis' => $avis,
        ],
    ];
}
//pour activer son deuxie espace 
public function activerPartenaire(Request $request)
{
    return $this->activerSecondEspace($request, 'partenaire');
}
//pemet d'activer son deuxime espace
public function activerClient(Request $request)
{  //gerer activation de deuxieme espace
    return $this->activerSecondEspace($request, 'client');
}

private function activerSecondEspace(Request $request, string $roleCible)
{
    $user = $request->user();
    $data = $request->validate([
        'surnom' => [
            'required',
            'string',
            'max:50',
            Rule::unique('utilisateurs', 'surnom')->ignore($user->id),
        ],
    ]);
    return DB::transaction(function () use ($request, $user, $data, $roleCible) {
        $user = Utilisateur::query()->lockForUpdate()->findOrFail($user->id);
        $roles = $user->workspaceRoles();
        $roleActuelAttendu = $roleCible === 'client' ? 'partenaire' : 'client';

        abort_if(
            $user->role !== $roleActuelAttendu
                || in_array($roleCible, $roles, true),
            409,
            'Cet espace est déjà activé ou ne correspond pas à votre espace actuel.'
        );
        //verifier la session pour 2FA
        $this->verifierSessionChangementEspace($request, $user->role);

        $roles[] = 'client';
        $roles[] = 'partenaire';
        $user->surnom = $data['surnom'];
        $user->roles = array_values(array_unique($roles));
        $user->role = $roleCible;
        $user->save();

        return response()->json([
            'message' => 'Espace ' . $roleCible . ' activé.',
            'user' => $user->only(['id', 'nom', 'prenom', 'surnom', 'email', 'role']) + [
                'roles' => $user->workspaceRoles(),
            ],
        ]);
    }, 3);
}

private function verifierSessionChangementEspace(Request $request, string $roleActuel): void
{
    abort_unless(in_array($roleActuel, ['client', 'partenaire'], true), 403);

    $tokenId = $request->user()->currentAccessToken()?->id ?? null;
    if (($tokenId && Cache::store('file')->has('connexion_2fa_session:' . $tokenId))
        || app(Session2faClient::class)->estVerifiee($request)
        || app(Session2faPartenaire::class)->estVerifiee($request)) {
        return;
    }

    throw new \Illuminate\Http\Exceptions\HttpResponseException(response()->json([
        'code' => 'VERIFICATION_NECESSAIRE',
        'message' => 'Vérifiez votre session pour changer d’espace.',
        'role_verification' => $roleActuel,
    ], 403));
}
//permet de changer entre deux espace 
public function changerEspace(Request $request)
{
    $data = $request->validate(['role' => 'required|in:client,partenaire']);

    return DB::transaction(function () use ($request, $data) {
        $user = Utilisateur::query()->lockForUpdate()->findOrFail($request->user()->id);
        abort_unless(
            in_array($data['role'], $user->workspaceRoles(), true),
            403,
            'Vous ne disposez pas de cet espace.'
        );

        if ($user->role !== $data['role']) {
            $this->verifierSessionChangementEspace($request, $user->role);
            $user->role = $data['role'];
            $user->save();
        }

        return response()->json([
            'message' => 'Espace changé.',
            'user' => $user->only(['id', 'nom', 'prenom', 'surnom', 'email', 'role']) + [
                'roles' => $user->workspaceRoles(),
            ],
        ]);
    }, 3);
}

public function envoyerCodeReset(Request $request)
{
    $data = $request->validate(['email' => 'required|email']);
    $user = Utilisateur::where('email', $data['email'])->first();
    $expiration = CodeParEmail::expiration();
    if ($user && $user->statut_compte !== 'suspendu') {
        $email = strtolower($user->email);
        $cache = Cache::store('file');
        $code = $cache->lock('reset_lock:' . $email)->block(5, function () use ($cache, $email, $expiration) {
            $precedent = $cache->get('reset_code:' . $email);
            do {
                $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            } while (isset($precedent['hash']) && Hash::check($code, $precedent['hash']));
            $cache->put('reset_code:' . $email, [
                'hash' => Hash::make($code), 'essais' => 0, 'expire_at' => $expiration->timestamp,
            ], $expiration);
            $cache->forget('reset_token:' . $email);
            return $code;
        });
        $secondes = CodeParEmail::DUREE_SECONDES;
        Mail::raw("Bonjour {$user->prenom},\n\nVotre code de réinitialisation du mot de passe KriTool est : {$code}.\nIl est valable {$secondes} secondes.",
            fn ($m) => $m->to($user->email)->subject('Votre code de réinitialisation du mot de passe'));
    }

    return response()->json(['message' => 'Un code de réinitialisation a été envoyé.', 'email' => $data['email']]
        + CodeParEmail::horloge($expiration));
}

public function verifierCodeReset(Request $request)
{
    $data = $request->validate(['email' => 'required|email', 'code' => 'required|digits:6']);
    $email = strtolower($data['email']);
    $cle = 'reset_code:' . $email;
    $cache = Cache::store('file');

    return $cache->lock('reset_lock:' . $email)->block(5, function () use ($cache, $email, $cle, $data) {
        $etat = $cache->get($cle);
        if (!$etat || !isset($etat['expire_at']) || now()->timestamp >= $etat['expire_at']) {
            return response()->json(['code' => 'CODE_EXPIRE', 'message' => 'Code expiré. Demandez un nouveau code.'], 422);
        }

        $maximum = CodeParEmail::essaisMaximum();
        if (!Hash::check($data['code'], $etat['hash'])) {
            $etat['essais']++;
            $limite = $etat['essais'] >= $maximum;
            if ($limite) {
                $cache->forget($cle);
            } else {
                $cache->put($cle, $etat, \Illuminate\Support\Carbon::createFromTimestamp($etat['expire_at']));
            }

            return response()->json([
                'code' => $limite ? 'CODE_TENTATIVES_MAX' : 'CODE_INCORRECT',
                'message' => $limite ? 'Trop de tentatives. Demandez un nouveau code.' : 'Code incorrect.',
                'attempts' => $etat['essais'],
                'max_attempts' => $maximum,
            ], $limite ? 429 : 422);
        }

        $cache->forget($cle);
        $jeton = Str::random(60);
        $cache->put('reset_token:' . $email, Hash::make($jeton), CodeParEmail::expiration());

        return response()->json(['message' => 'Code vérifié', 'reset_token' => $jeton]);
    });
}


public function reinitialiserMotDePasse(Request $request){

    $data=$request->validate([
    'email'=>'required|email',
    'reset_token'=>'required|string',
    'mot_de_passe'=>'required|string|min:8|confirmed',
]);

$cle='reset_token:'.strtolower($data['email']);

$hash=Cache::store('file')->get($cle);

$user=Utilisateur::where('email',$data['email'])->first();

if(!$hash || !$user || !Hash::check($data['reset_token'],$hash)){
    return response()->json([
        'message'=>'Session de réinitialisation expirée essayez de recommencez.'
    ],422);
}


$user->mot_de_passe=Hash::make($data['mot_de_passe']);
$user->save();

Cache::store('file')->forget($cle);

$user->tokens()->delete();

return response()->json([
    'message'=>'Mot de passe modifié.Vous pouvez vous connecter.'
]);
}
}
