<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::get('/', function () {
    return view('welcome');
});

Route::get('/storage/objets/{photo}', function (string $photo) {
    $path = Storage::disk('public')->path("objets/{$photo}");
    abort_unless(is_file($path), 404);

    return response()->file($path, [
        'X-Content-Type-Options' => 'nosniff',
        'Cache-Control' => 'public, max-age=86400',
    ]);
})->where('photo', '(?:[0-9]+/)?[A-Za-z0-9_-]+\\.(?i:jpe?g|png|webp|avif)');
