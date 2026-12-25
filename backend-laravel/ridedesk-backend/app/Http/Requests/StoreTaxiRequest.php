<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTaxiRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $taxiId = $this->route('taxi')?->id;

        return [
            'reg_number' => ['required', 'string', 'max:30', Rule::unique('taxis', 'reg_number')->ignore($taxiId)],
            'vehicle_type' => ['required', Rule::in(['sedan', 'suv', 'hatchback', 'mini_bus'])],
            'make_model' => ['required', 'string', 'max:100'],
            'year_of_manufacture' => ['required', 'integer', 'min:1990', 'max:' . (date('Y') + 1)],
            'seating_capacity' => ['required', 'integer', 'min:1', 'max:60'],
            'fuel_type' => ['required', Rule::in(['petrol', 'diesel', 'cng', 'ev'])],
            'daily_rate' => ['required', 'numeric', 'min:0'],
            'status' => ['required', Rule::in(['available', 'on_rent', 'maintenance', 'inactive'])],
            'driver_id' => ['nullable', 'exists:drivers,id'],
            'odometer_reading' => ['nullable', 'integer', 'min:0'],
            'document' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:4096'],
            'notes' => ['nullable', 'string'],
        ];
    }
}
