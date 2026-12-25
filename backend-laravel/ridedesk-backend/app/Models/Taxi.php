<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Taxi extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'reg_number', 'vehicle_type', 'make_model', 'year_of_manufacture',
        'seating_capacity', 'fuel_type', 'daily_rate', 'status', 'driver_id',
        'odometer_reading', 'document_path', 'notes',
    ];

    protected $casts = [
        'daily_rate' => 'decimal:2',
    ];

    public function driver()
    {
        return $this->belongsTo(Driver::class);
    }
}
