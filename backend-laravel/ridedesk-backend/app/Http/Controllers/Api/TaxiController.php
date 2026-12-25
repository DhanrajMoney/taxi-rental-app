<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTaxiRequest;
use App\Models\Taxi;
use Illuminate\Http\Request;

class TaxiController extends Controller
{
    // GET /api/taxis?search=&status=&type=
    public function index(Request $request)
    {
        $query = Taxi::with('driver');

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('reg_number', 'like', "%{$search}%")
                  ->orWhere('make_model', 'like', "%{$search}%");
            });
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($type = $request->query('type')) {
            $query->where('vehicle_type', $type);
        }

        return response()->json(
            $query->latest()->paginate($request->integer('per_page', 15))
        );
    }

    // POST /api/taxis
    public function store(StoreTaxiRequest $request)
    {
        $data = $request->validated();

        if ($request->hasFile('document')) {
            $data['document_path'] = $request->file('document')->store('taxis/documents', 'public');
        }

        $taxi = Taxi::create($data);

        return response()->json($taxi->load('driver'), 201);
    }

    // GET /api/taxis/{taxi}
    public function show(Taxi $taxi)
    {
        return response()->json($taxi->load('driver'));
    }

    // PUT /api/taxis/{taxi}
    public function update(StoreTaxiRequest $request, Taxi $taxi)
    {
        $data = $request->validated();

        if ($request->hasFile('document')) {
            $data['document_path'] = $request->file('document')->store('taxis/documents', 'public');
        }

        $taxi->update($data);

        return response()->json($taxi->load('driver'));
    }

    // DELETE /api/taxis/{taxi}  (soft delete)
    public function destroy(Taxi $taxi)
    {
        $taxi->delete();

        return response()->json(['message' => 'Taxi removed'], 200);
    }
}
