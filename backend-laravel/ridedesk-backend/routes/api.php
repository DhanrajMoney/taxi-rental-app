<?php

use App\Http\Controllers\Api\DriverController;
use App\Http\Controllers\Api\TaxiController;
use Illuminate\Support\Facades\Route;

Route::apiResource('taxis', TaxiController::class);
Route::apiResource('drivers', DriverController::class);
