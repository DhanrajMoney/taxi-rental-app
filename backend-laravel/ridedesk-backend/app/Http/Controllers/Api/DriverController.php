<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreDriverRequest;
use App\Models\Driver;
use Illuminate\Http\Request;

class DriverController extends Controller
{
    // GET /api/drivers?search=&status=
    public function index(Request $request)
    {
        $query = Driver::query();

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%")
                  ->orWhere('license_number', 'like', "%{$search}%");
            });
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return response()->json(
            $query->latest()->paginate($request->integer('per_page', 15))
        );
    }

    // POST /api/drivers
    public function store(StoreDriverRequest $request)
    {
        $data = $request->validated();

        if ($request->hasFile('photo')) {
            $data['photo_path'] = $request->file('photo')->store('drivers/photos', 'public');
        }
        if ($request->hasFile('document')) {
            $data['document_path'] = $request->file('document')->store('drivers/documents', 'public');
        }

        $driver = Driver::create($data);

        return response()->json($driver, 201);
    }

    // GET /api/drivers/{driver}
    public function show(Driver $driver)
    {
        return response()->json($driver->load('taxi'));
    }

    // PUT /api/drivers/{driver}
    public function update(StoreDriverRequest $request, Driver $driver)
    {
        $data = $request->validated();

        if ($request->hasFile('photo')) {
            $data['photo_path'] = $request->file('photo')->store('drivers/photos', 'public');
        }
        if ($request->hasFile('document')) {
            $data['document_path'] = $request->file('document')->store('drivers/documents', 'public');
        }

        $driver->update($data);

        return response()->json($driver);
    }

    // DELETE /api/drivers/{driver}  (soft delete)
    public function destroy(Driver $driver)
    {
        $driver->delete();

        return response()->json(['message' => 'Driver removed'], 200);
    }
}
