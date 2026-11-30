<?php 
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Code2fa extends Model {
protected $table='codes_2fa';
const UPDATED_AT=null;
protected $fillable = ['utilisateur_id','code_hash','expire_at','essais','utilise'];
protected $casts=['expire_at'=>'datetime','utilise'=>'boolean'];

}