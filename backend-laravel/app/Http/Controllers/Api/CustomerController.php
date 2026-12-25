<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    public function index(Request $request)
    {
        $query = Customer::with('office');

        if ($request->user()?->role === 'staff' && $request->user()->office_id) {
            $query->where('office_id', $request->user()->office_id);
        } elseif ($officeId = $request->query('office_id')) {
            $query->where('office_id', $officeId);
        }

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $perPage = min(max($request->integer('per_page', 20), 1), 100);

        return response()->json(
            $query->orderBy('name')->paginate($perPage)
        );
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:50', 'unique:customers,phone'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string'],
            'office_id' => ['nullable', 'exists:offices,id'],
        ]);

        if ($request->user()?->role === 'staff' && $request->user()->office_id) {
            $validated['office_id'] = $request->user()->office_id;
        }

        $customer = Customer::create($validated);

        return response()->json($customer->load('office'), 201);
    }

    public function show(Request $request, Customer $customer)
    {
        if ($this->deniesOfficeAccess($request, $customer)) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        return response()->json($customer->load(['office', 'bookings.taxi', 'bookings.driver', 'bookings.expenses']));
    }

    public function update(Request $request, Customer $customer)
    {
        if ($this->deniesOfficeAccess($request, $customer)) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'phone' => ['sometimes', 'required', 'string', 'max:50', 'unique:customers,phone,'.$customer->id],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string'],
            'office_id' => ['nullable', 'exists:offices,id'],
        ]);

        if ($request->user()?->role === 'staff' && $request->user()->office_id) {
            $validated['office_id'] = $request->user()->office_id;
        }

        $customer->update($validated);

        return response()->json($customer->load('office'));
    }

    public function destroy(Request $request, Customer $customer)
    {
        if ($this->deniesOfficeAccess($request, $customer)) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $customer->delete();

        return response()->json(['message' => 'Customer deleted successfully.']);
    }

    private function deniesOfficeAccess(Request $request, Customer $customer): bool
    {
        $user = $request->user();

        return $user?->role === 'staff'
            && $user->office_id
            && (int) $customer->office_id !== (int) $user->office_id;
    }
}
