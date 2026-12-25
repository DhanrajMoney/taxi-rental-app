<?php

use App\Models\Setting;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('settings')->updateOrInsert(
            ['key' => 'company_cin_number'],
            [
                'value' => '',
                'group' => 'general',
                'description' => 'Company Corporate Identification Number (CIN)',
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );

        Setting::flushCache();
    }

    public function down(): void
    {
        DB::table('settings')->where('key', 'company_cin_number')->delete();
        Setting::flushCache();
    }
};
