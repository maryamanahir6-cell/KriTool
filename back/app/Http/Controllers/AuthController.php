<?php 
namespace App\Http\Controllers;
use App\Models\code2fa;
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

//post/api/inscription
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
//creer utilsateur
$user=Utilisateur::create($data);
//envoyer le code de verif
$this->envoyerCode($user);
return response()->json(['message'=>'compte cree un code de vérification a été envoyé par email',
'email'=>$user->email],201);

}

//traitement de connexion POST/api/connexion
 
public function connexion(Request $request){
    $data=$request->validate([ 'email'=>'required|email', 
    'mot_de_passe'=>'required|string',]);

    $user=Utilisateur::where('email',$data['email'])->first();
    if(!$user || !Hash::check($data['mot_de_passe'],$user->mot_de_passe)){
        return response()->json(['message'=>'email ou mot de passe incorrect'],401);

    }
    //le compte est suspendu
    if($user->statut_compte=='suspendu'){
         return response()->json(['message'=>'Votre compte est suspendu'],403);

    }
    return response()->json([
        'message' => 'Connexion réussie',
        'email' => $user->email,
        'token' => $user->createToken('auth')->plainTextToken,
    ]);
}
//genere le code a 6 chiffre
private function envoyerCode(Utilisateur $user):void{
    //pour invalier les anciens code $
    code2fa::where('utilisateur_id',$user->id)->where('utilise',false)->update(['utilise'=>true]);
    $minutes=(int) DB::table('parametres')->where('cle','duree_validite_code_2fa_min')->value('valeur')?:2;
    $code =str_pad((string) random_int(0,999999),6,'0',STR_PAD_LEFT);
    code2fa::create([
        'utilisateur_id'=>$user->id,
        'code_hash'=>Hash::make($code),
        'expire_at'=>now()->addMinutes($minutes),
        
    ]);
    //
    Mail::raw("bonjour {$user->prenom},\n\nvotre code de vérification JIR est:{$code}\n
    "
    ."il est valable {$minutes} minutes.\n\n",
    fn ($m)=>$m->to($user->email)->subject('Votre code de vérification de'));
    
}
//verifier le code POST/API/VERIFIER
public function verifierCode(Request $request ){
    $data=$request->validate(['email'=>'required|email',
    'code'=>'required|digits:6'],);
    $user=Utilisateur::where('email',$data['email'])->first();
    $code =$user?Code2fa::where('utilisateur_id',$user->id)
    ->where('utilise',false)
    ->where('expire_at','>',now())
    ->latest('id')
    ->first()
    :null;
    if(!$code){
        //422 LE SRVEUR A BIEN RECU LA REQUETE MS NE PEUT APS LA TRAITE CAR IL NE RESPECTE PAS LES REGLE
        return response()->json(['message'=>'code expire ou invalide demandez un nouveau code'],422);

    }
    //le nombre d'essais
    $essaisMax=(int) DB::table('parametres')->where('cle','essais_max_2fa')->value('valeur')?:3;

    if (!Hash::check($data['code'], $code->code_hash)) {
    $code->increment('essais');

    if ($code->essais >= $essaisMax) {
        return response()->json([
            'message' => 'Trop de tentatives. Demandez un nouveau code.'
        ], 429);
    }

    return response()->json([
        'message' => 'Code incorrect.'
    ], 422);
}
    if(!Hash::check($data['code'],$code->code_hash)){
        $code->increment('essais');
        return response()->json(['message'=>'code incorrect'],422);
    }
    if($user->statut_compte=='suspendu'){
        return response()->json(['message'=>'votre compte est suspendu'],403);
    }
    //on update le code utilser
    $code->update(['utilise'=>true]);
    return response()->json(['message'=>'Connexion réussie',
    'token'=>$user->createToken('auth')->plainTextToken,
     'utilisateur'=>$user->only(['id','nom','prenom','surnom','email']),]);

}   

// POST /API/2FA/RENVOYER
public function renvoyerCode(Request $request){
    $data=$request->validate(['email'=>'required|email']);
    $user=Utilisateur::where('email',$data['email'])->first();
    if($user && $user->statut_compte!=='suspendu'){
        $this->envoyerCode($user);
    }
    return response()->json(['message'=>'un nouveau code a ete envoyer']);
    
}

//la fonction de deconnection POST/API/deconnexion
public function deconnexion(Request $request){
    app(Session2faClient::class)->reinitialiser($request);
    app(Session2faPartenaire::class)->reinitialiser($request);
    $request->user()->currentAccessToken()->delete();
     return response()->json(['message'=>'Déconnecté']);

}
//GET/API/PROFILE
//recupere les infos de l'utilisateur actiuelle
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

public function activerPartenaire(Request $request)
{
    return $this->activerSecondEspace($request, 'partenaire');
}

public function activerClient(Request $request)
{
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
    return DB::transaction(function () use ($user, $data, $roleCible) {
        $user = Utilisateur::query()->lockForUpdate()->findOrFail($user->id);
        $roles = $user->workspaceRoles();
        $roleActuelAttendu = $roleCible === 'client' ? 'partenaire' : 'client';

        abort_if(
            $user->role !== $roleActuelAttendu
                || in_array($roleCible, $roles, true),
            409,
            'Cet espace est déjà activé ou ne correspond pas à votre espace actuel.'
        );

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

public function changerEspace(Request $request)
{
    $user = $request->user();
    $data = $request->validate([
        'role' => 'required|in:client,partenaire',
    ]);
    $roles = $user->workspaceRoles();

    abort_unless(
        in_array($data['role'], $roles, true),
        403,
        'Vous ne disposez pas de cet espace.'
    );

    $user->role = $data['role'];
    $user->save();

    return response()->json([
        'message' => 'Espace changé.',
        'user' => $user->only(['id', 'nom', 'prenom', 'surnom', 'email', 'role']) + [
            'roles' => $user->workspaceRoles(),
        ],
    ]);
}
// pour le mot de pase oublier
public function envoyerCodeReset(Request $request){
      $data=$request->validate(['email'=>'required|email']); 
       $user=Utilisateur::where('email',$data['email'])->first();
        if($user && $user->statut_compte!=='suspendu'){
              
        $code=str_pad((string) random_int(0,999999),6,'0',STR_PAD_LEFT);
        Cache::store('file')->put('reset_code:'.strtolower($user->email),
                             ['hash'=>Hash::make($code),'essais'=>0], now()->addMinutes(2));

        Cache::store('file')->forget('reset_token:'.strtolower($user->email));
        Mail::raw("Bonjour {$user->prenom},\n\nVotre code de réinitialisation du mot de passe JIR est : {$code}\n"
            ."Il est valable 2 minutes.\n\n",
            fn ($m) => $m->to($user->email)->subject('Votre code de réinitialisation du mot de passe'));
        }
        return response()->json(['message'=>'un code de réinitialisation a été envoyé. Vérifiez votre boîte de réception.','email'=>$data['email']]);
    }

     //POST /API/MOT-DE-PASSE/verifier-code
     public function verifierCodeReset(Request $request){
          $data=$request->validate(['email'=>'required|email',
          'code'=>'required|digits:6']);
          $cle='reset_code:'.strtolower($data['email']);
           $etat=Cache::store('file')->get($cle);
            if(!$etat){
           return response()->json(['message'=>'Code expiré ou invalide. 
           Demandez un nouveau code.'],422);
    }
    //le nombe des esaais max 
    $essaisMax=(int) DB::table('parametres')->where('cle','essais_max_2fa')->value('valeur')?:3;
    if(!Hash::check($data['code'],$etat['hash'])){
        $etat['essais']++;
        if($etat['essais']>=$essaisMax){
            Cache::store('file')->forget($cle);
            return response()->json(['message'=>'Trop de tentatives. 
            Demandez un nouveau code.'],429);
        }
        Cache::store('file')->put($cle,$etat,now()->addMinutes(2));
        return response()->json(['message'=>'Code incorrect.'],422);
    }
    //si le code est bon 
    Cache::store('file')->forget($cle);
    $jeton=Str::random(60);
    Cache::store('file')->put('reset_token:'.strtolower($data['email']),Hash::make($jeton),now()->addMinutes(2));
    return response()->json(['message'=>'Code vérifié','reset_token'=>$jeton]);
}
//POST/API/MOT-DE6PASSE/
public function reinitialiserMotDePasse(Request $request){
    //recuperation des donnees
    $data=$request->validate([
    'email'=>'required|email',
    'reset_token'=>'required|string',
    'mot_de_passe'=>'required|string|min:8|confirmed',
]);
//constriure une cle unique 
$cle='reset_token:'.strtolower($data['email']);
//recupere le toke enregister
$hash=Cache::store('file')->get($cle);
//cherche utilisateur 
$user=Utilisateur::where('email',$data['email'])->first();
//verif de securite
if(!$hash || !$user || !Hash::check($data['reset_token'],$hash)){
    return response()->json([
        'message'=>'Session de réinitialisation expirée essayez de recommencez.'
    ],422);
}
//modifier le mot de passe 

$user->mot_de_passe=Hash::make($data['mot_de_passe']);//hasher le mot de passe
$user->save();//enregister dans la bse de donnees
//supprime le token de cache
Cache::store('file')->forget($cle);
//deconnecte toutes les sessions
$user->tokens()->delete();
//messsage de succes
return response()->json([
    'message'=>'Mot de passe modifié.Vous pouvez vous connecter.'
]);
}
}
