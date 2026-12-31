<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class SensorController extends Controller
{
    // =====================================
    // FLASK API URL
    // =====================================
    private $flaskUrl = 'http://127.0.0.1:5000';

    // =====================================
    // ROBODK SERVICE URL
    // =====================================
    private $robodkUrl = 'http://127.0.0.1:5050';

    // WINDOW SIZE MOVING AVERAGE
    private $windowSize = 5;

    // JUMLAH PEMBACAAN STABIL BERTURUT-TURUT SEBELUM TRIGGER ROBOT
    private $stabilityWindow = 3;

    // =====================================
    // MOVING AVERAGE FILTER
    // Rumus: X_avg = (1/N) * sum(X_i) untuk i = 1 sampai N
    // =====================================
    private function movingAverage($key, $newValue)
    {
        $buffer = Cache::get("buffer_{$key}", []);
        array_push($buffer, $newValue);

        if (count($buffer) > $this->windowSize) {
            array_shift($buffer);
        }

        Cache::put("buffer_{$key}", $buffer, 60);
        return array_sum($buffer) / count($buffer);
    }

    // =====================================
    // STABILITY CHECK + TRIGGER ROBODK
    // Hanya MENCOBA kirim sekali per transisi gestur stabil —
    // baik itu berhasil dieksekusi maupun ditolak (urutan salah).
    // Mencegah spam request selama user menahan gestur yang sama.
    // =====================================
    private function checkAndTriggerRobot($prediction)
    {
        if ($prediction < 0) {
            return null;
        }

        $buffer = Cache::get('gesture_stability_buffer', []);
        array_push($buffer, $prediction);

        if (count($buffer) > $this->stabilityWindow) {
            array_shift($buffer);
        }
        Cache::put('gesture_stability_buffer', $buffer, 10);

        // Belum cukup data, atau belum stabil (masih campur beberapa label)
        if (count($buffer) < $this->stabilityWindow || count(array_unique($buffer)) > 1) {
            return null;
        }

        // Sudah pernah DICOBA untuk gestur stabil ini (sukses ATAU gagal) — jangan ulang
        $lastAttempted = Cache::get('last_gesture_attempted');
        if ($lastAttempted === $prediction) {
            return null;
        }

        // Tandai sudah dicoba SEBELUM kirim, supaya tidak dobel kalau request lambat
        Cache::put('last_gesture_attempted', $prediction, 300);

        try {
            $response = Http::timeout(1.5)->post("{$this->robodkUrl}/execute", [
                'prediction' => $prediction,
            ]);

            $result = $response->json();

            if ($response->successful()) {
                Cache::put('last_gesture_sent_to_robot', $prediction, 300);
                return [
                    'success' => true,
                    'skipped' => $result['skipped'] ?? false,
                    'message' => $result['message'] ?? 'Eksekusi dimulai',
                ];
            }

            // RoboDK menolak (409: urutan salah, atau busy)
            return [
                'success'       => false,
                'error'         => $result['error'] ?? 'RoboDK menolak permintaan',
                'current_state' => $result['current_state'] ?? null,
            ];

        } catch (\Exception $e) {
            return [
                'success' => false,
                'error'   => 'RoboDK service offline',
            ];
        }
    }

    // =====================================
    // RECEIVE SENSOR FROM ESP32
    // POST /api/sensor
    // =====================================
    public function update(Request $request)
    {
        // VALIDASI INPUT
        $request->validate([
            'f1' => 'required|numeric',
            'f2' => 'required|numeric',
            'ax' => 'required|numeric',
            'ay' => 'required|numeric',
            'az' => 'required|numeric',
        ]);

        // STEP 1: NILAI MENTAH DARI ESP32
        $raw = [
            'f1' => (float) $request->f1,
            'f2' => (float) $request->f2,
            'ax' => (float) $request->ax,
            'ay' => (float) $request->ay,
            'az' => (float) $request->az,
        ];

        // STEP 2: MOVING AVERAGE FILTER
        // Menstabilkan nilai sensor sebelum dikirim ke Flask
        $filtered = [
            'f1' => $this->movingAverage('f1', $raw['f1']),
            'f2' => $this->movingAverage('f2', $raw['f2']),
            'ax' => $this->movingAverage('ax', $raw['ax']),
            'ay' => $this->movingAverage('ay', $raw['ay']),
            'az' => $this->movingAverage('az', $raw['az']),
        ];

        // STEP 3: KIRIM KE FLASK UNTUK PREDIKSI KNN
        // Flask yang melakukan normalisasi Min-Max dan prediksi
        $gesture     = '-';
        $prediction  = -1;
        $flaskOnline = false;

        try {
            $response = Http::timeout(2)->get("{$this->flaskUrl}/predict", [
                'f1' => $filtered['f1'],
                'f2' => $filtered['f2'],
                'ax' => $filtered['ax'],
                'ay' => $filtered['ay'],
                'az' => $filtered['az'],
            ]);

            if ($response->successful()) {
                $flaskData   = $response->json();
                $gesture     = $flaskData['gesture']    ?? '-';
                $prediction  = $flaskData['prediction'] ?? -1;
                $flaskOnline = true;
            }
        } catch (\Exception $e) {
            // Flask offline atau timeout — lanjut tanpa prediksi
            $gesture     = 'Flask Offline';
            $prediction  = -1;
            $flaskOnline = false;
        }

        // STEP 3.5: CEK STABILITAS & TRIGGER ROBODK
        // Tidak memblokir respons ke ESP32 secara berarti (timeout pendek)
        $robodkResult = $this->checkAndTriggerRobot($prediction);

        // STEP 4: SIMPAN KE CACHE
        $sensor = [
            'raw'          => $raw,
            'filtered'     => $filtered,
            'gesture'      => $gesture,
            'prediction'   => $prediction,
            'flask_online' => $flaskOnline,
            'robodk'       => $robodkResult,
            'timestamp'    => now()->toDateTimeString(),
        ];

        Cache::put('live_sensor', $sensor, 60);

        return response()->json([
            'status' => 'success',
            'data'   => $sensor,
        ]);
    }

    // =====================================
    // GET REALTIME SENSOR
    // GET /api/live
    // =====================================
    public function live()
    {
        $sensor = Cache::get('live_sensor');

        if (!$sensor) {
            return response()->json([
                'status' => 'offline',
                'data'   => null,
            ]);
        }

        return response()->json([
            'status' => 'online',
            'data'   => $sensor,
        ]);
    }

    // =====================================
    // RESET MONITORING
    // POST /api/sensor/reset
    // =====================================
    public function reset()
    {
        Cache::forget('live_sensor');

        foreach (['f1', 'f2', 'ax', 'ay', 'az'] as $key) {
            Cache::forget("buffer_{$key}");
        }

        Cache::forget('gesture_stability_buffer');
        Cache::forget('last_gesture_sent_to_robot');
        Cache::forget('last_gesture_attempted');

        return response()->json([
            'status'  => 'reset',
            'message' => 'Monitoring berhasil dihentikan',
        ]);
    }

    // =====================================
    // CEK STATUS FLASK
    // GET /api/flask-status
    // =====================================
    public function flaskStatus()
    {
        try {
            $response = Http::timeout(2)->get("{$this->flaskUrl}/");
            return response()->json([
                'flask_online' => $response->successful(),
                'message'      => $response->successful() ? 'Flask berjalan' : 'Flask tidak merespons',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'flask_online' => false,
                'message'      => 'Flask offline: ' . $e->getMessage(),
            ]);
        }
    }
}