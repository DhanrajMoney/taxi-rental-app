<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Driver extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'name', 'phone', 'email', 'license_number', 'license_expiry',
        'address', 'joining_date', 'status', 'photo_path', 'document_path', 'notes',
    ];

    protected $casts = [
        'license_expiry' => 'date',
        'joining_date' => 'date',
    ];

    public function taxi()
    {
        return $this->hasOne(Taxi::class);
    }
}
