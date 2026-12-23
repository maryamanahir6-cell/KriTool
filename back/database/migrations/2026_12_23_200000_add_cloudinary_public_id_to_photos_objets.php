<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('photos_objets', 'cloudinary_public_id')) {
            Schema::table('photos_objets', function (Blueprint $table) {
                $table->string('cloudinary_public_id')->nullable();
            });
        }
    }

    public function down(): void
    {
        // The column may predate this migration; keep its stored public IDs on rollback.
    }
};
