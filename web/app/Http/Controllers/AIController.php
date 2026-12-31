<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use App\Models\GestureProfile;
use App\Models\GestureSample;

class AIController extends Controller
{
    // =====================================
    // FLASK API URL
    // =====================================
    private $flaskUrl = 'http://127.0.0.1:5000';

    // =====================================
    // MAPPING GESTURE NAME → LABEL INT
    // Konsisten dengan Flask
    // =====================================
    private $gestureLabelMap = [
        'open_hand'  => 0,
        'close_hand' => 1,
        'half_close' => 2,
        'tilt_left'  => 3,
        'tilt_right' => 4,
    ];

    // =====================================
    // TRAIN KNN VIA FLASK /analyze
    // POST /api/ai/analyze
    // =====================================
    public function analyze(Request $request)
    {
        try {
            // ── STEP 1: Ambil semua profile + sampel ──
            $profiles = GestureProfile::with(['profile', 'samples'])->get();

            if ($profiles->isEmpty()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Tidak ada dataset. Rekam gesture terlebih dahulu.',
                ], 422);
            }

            // ── STEP 2: Susun payload untuk Flask ─────
            $flaskProfiles = [];
            $totalSkipped  = 0; // untuk laporan berapa baris corrupt yang dibuang

            foreach ($profiles as $gp) {
                $gestureName = strtolower(str_replace(' ', '_', $gp->gesture_name));

                if (!array_key_exists($gestureName, $this->gestureLabelMap)) {
                    continue;
                }

                if ($gp->samples->isEmpty()) {
                    continue;
                }

                $sampleList   = [];
                $skippedCount = 0;

                foreach ($gp->samples as $sample) {
                    // ── FILTER DATA CORRUPT ───────────
                    // Sensor flex tidak mungkin membaca 0 secara fisik
                    // (rentang wajar ratusan, lihat Tabel 3.6-3.9).
                    // Nilai 0 mengindikasikan sensor disconnect/glitch
                    // sesaat saat perekaman, bukan gestur valid.
                    if ((float) $sample->f1 <= 0 || (float) $sample->f2 <= 0) {
                        $skippedCount++;
                        $totalSkipped++;
                        continue;
                    }

                    $sampleList[] = [
                        'id' => $sample->id,
                        'f1' => (float) $sample->f1,
                        'f2' => (float) $sample->f2,
                        'ax' => (float) $sample->ax,
                        'ay' => (float) $sample->ay,
                        'az' => (float) $sample->az,
                    ];
                }

                if ($skippedCount > 0) {
                    \Log::warning("[AIController] Profile {$gp->id} ({$gestureName}): dibuang {$skippedCount} sampel corrupt (f1/f2 <= 0)");
                }

                // Setelah filter, pastikan masih ada cukup sampel valid
                if (empty($sampleList)) {
                    continue;
                }

                $flaskProfiles[] = [
                    'id'           => $gp->id,
                    'gesture_name' => $gestureName,
                    'samples'      => $sampleList,
                ];
            }

            if (empty($flaskProfiles)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Tidak ada sampel valid untuk dilatih setelah filter data corrupt.',
                ], 422);
            }

            // ── STEP 3: Kirim ke Flask /analyze ───────
            $response = Http::timeout(120)->post("{$this->flaskUrl}/analyze", [
                'profiles' => $flaskProfiles,
            ]);

            if (!$response->successful()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Flask error: ' . $response->body(),
                ], 500);
            }

            $result = $response->json();

            if (!($result['success'] ?? false)) {
                return response()->json([
                    'success' => false,
                    'message' => $result['error'] ?? 'Training gagal di Flask.',
                ], 422);
            }

            // ── STEP 4: Simpan hasil ke database ──────
            $profileStats = $result['profile_stats'] ?? [];

            foreach ($profiles as $gp) {
                $pid = $gp->id;

                if (!isset($profileStats[$pid])) {
                    continue;
                }

                $stats = $profileStats[$pid];

                $gp->update([
                    'total_sample' => $gp->samples->count(),

                    'avg_f1' => $stats['avg_f1'] ?? 0,
                    'avg_f2' => $stats['avg_f2'] ?? 0,
                    'avg_ax' => $stats['avg_ax'] ?? 0,
                    'avg_ay' => $stats['avg_ay'] ?? 0,
                    'avg_az' => $stats['avg_az'] ?? 0,

                    'std_f1' => $stats['std_f1'] ?? 0,
                    'std_f2' => $stats['std_f2'] ?? 0,
                    'std_ax' => $stats['std_ax'] ?? 0,
                    'std_ay' => $stats['std_ay'] ?? 0,
                    'std_az' => $stats['std_az'] ?? 0,

                    'min_f1' => $stats['min_f1'] ?? 0,
                    'max_f1' => $stats['max_f1'] ?? 0,
                    'min_f2' => $stats['min_f2'] ?? 0,
                    'max_f2' => $stats['max_f2'] ?? 0,
                    'min_ax' => $stats['min_ax'] ?? 0,
                    'max_ax' => $stats['max_ax'] ?? 0,
                    'min_ay' => $stats['min_ay'] ?? 0,
                    'max_ay' => $stats['max_ay'] ?? 0,
                    'min_az' => $stats['min_az'] ?? 0,
                    'max_az' => $stats['max_az'] ?? 0,

                    'ai_analysis' => sprintf(
                        'KNN K=%d | Akurasi=%.2f%% | Sampel=%d',
                        $result['k_value'],
                        $result['accuracy_percent'],
                        $result['total_samples']
                    ),
                ]);

                $normalizedSamples = $stats['normalized_samples'] ?? [];

                $normLookup = [];
                foreach ($normalizedSamples as $ns) {
                    if (isset($ns['id'])) {
                        $normLookup[$ns['id']] = $ns;
                    }
                }

                foreach ($gp->samples as $sample) {
                    if (!isset($normLookup[$sample->id])) {
                        continue;
                    }

                    $ns = $normLookup[$sample->id];

                    $sample->update([
                        'f1_norm' => $ns['f1_norm'] ?? 0,
                        'f2_norm' => $ns['f2_norm'] ?? 0,
                        'ax_norm' => $ns['ax_norm'] ?? 0,
                        'ay_norm' => $ns['ay_norm'] ?? 0,
                        'az_norm' => $ns['az_norm'] ?? 0,
                    ]);
                }
            }

            // ── STEP 5: Return hasil ke frontend ──────
            return response()->json([
                'success'                => true,
                'message'                => 'Model KNN berhasil dilatih dan database diperbarui',
                'k_value'                => $result['k_value'],
                'accuracy'               => $result['accuracy'],
                'accuracy_percent'       => $result['accuracy_percent'],
                'total_samples'          => $result['total_samples'],
                'unique_samples'         => $result['unique_samples'],
                'train_samples'          => $result['train_samples'],
                'test_samples'           => $result['test_samples'],
                'gesture_distribution'   => $result['gesture_distribution'],
                'confusion_matrix'       => $result['confusion_matrix'],
                'classification_report'  => $result['classification_report'],
                'calib_params'           => $result['calib_params'] ?? [],
                'samples_filtered_out'   => $totalSkipped, // ← baru: transparansi berapa yang dibuang
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 500);
        }
    }
}