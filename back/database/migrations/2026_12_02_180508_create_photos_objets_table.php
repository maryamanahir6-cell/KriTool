<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
    Schema::create('photos_objets', function (Blueprint $table) {
    $table->id();

    $table->unsignedInteger('objet_id');

    $table->string('chemin', 255);
    $table->unsignedTinyInteger('ordre')->default(0);

    $table->timestamps();

    $table->foreign('objet_id')
          ->references('id')
          ->on('objets')
          ->onDelete('cascade')
          ->onUpdate('cascade');
});
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('photos_objets');
    }
};
