<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'success' => true,
        'service' => 'BIMS API',
        'status'  => 'ok',
    ]);
});
