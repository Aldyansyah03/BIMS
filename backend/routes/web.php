<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return redirect()->away(config('app.frontend_url', 'https://bims.biz.id'));
});

Route::fallback(function (Request $request) {
    if ($request->is('api/*') || $request->expectsJson()) {
        return response()->json([
            'success' => false,
            'message' => 'Endpoint tidak ditemukan.',
        ], 404);
    }

    return redirect()->away(config('app.frontend_url', 'https://bims.biz.id'));
});
