<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gesture_samples', function (Blueprint $table) {

            $table->id();

            $table->foreignId('gesture_profile_id')
                ->constrained('gesture_profiles')
                ->onDelete('cascade');

            // Raw Sensor
            $table->float('f1');
            $table->float('f2');

            $table->float('ax');
            $table->float('ay');
            $table->float('az');

            // Normalisasi
            $table->float('f1_norm')->nullable();
            $table->float('f2_norm')->nullable();

            $table->float('ax_norm')->nullable();
            $table->float('ay_norm')->nullable();
            $table->float('az_norm')->nullable();

            $table->timestamps();

        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gesture_samples');
    }
};