import { useState, useRef, useEffect, useCallback } from "react";

// =====================================================
// GESTURE ICON MAP
// =====================================================
const GESTURE_ICONS = {
    "OPEN HAND":  "🖐",
    "CLOSE HAND": "✊",
    "HALF CLOSE": "👌",
    "TILT LEFT":  "👈",
    "TILT RIGHT": "👉",
};

export default function Monitoring() {
    // =====================================================
    // STATE
    // =====================================================
    const [sensor, setSensor] = useState({
        f1: 0, f2: 0,
        ax: 0, ay: 0, az: 0,
        gesture: "-",
        prediction: -1,
        robodk: null,
        timestamp: null,
    });

    const [status, setStatus]             = useState("Offline");
    const [flaskOnline, setFlaskOnline]   = useState(false);
    const [isMonitoring, setIsMonitoring] = useState(false);

    const pollingRef      = useRef(null);
    const flaskPollingRef = useRef(null);

    // =====================================================
    // POLLING FLASK STATUS (setiap 3 detik, independen)
    // =====================================================
    const fetchFlaskStatus = useCallback(async () => {
        try {
            const res  = await fetch("/api/flask-status");
            const json = await res.json();
            setFlaskOnline(json.flask_online === true);
        } catch {
            setFlaskOnline(false);
        }
    }, []);

    useEffect(() => {
        fetchFlaskStatus();
        flaskPollingRef.current = setInterval(fetchFlaskStatus, 3000);
        return () => clearInterval(flaskPollingRef.current);
    }, [fetchFlaskStatus]);

    // =====================================================
    // POLLING LARAVEL /api/live setiap 500ms
    // =====================================================
    const fetchLive = useCallback(async () => {
        try {
            const res  = await fetch("/api/live");
            const json = await res.json();

            if (json.status === "online" && json.data) {
                const d = json.data;
                setSensor({
                    f1: Math.round(d.raw?.f1 ?? 0),
                    f2: Math.round(d.raw?.f2 ?? 0),
                    ax: Math.round(d.raw?.ax ?? 0),
                    ay: Math.round(d.raw?.ay ?? 0),
                    az: Math.round(d.raw?.az ?? 0),
                    gesture:    d.gesture    ?? "-",
                    prediction: d.prediction ?? -1,
                    robodk:     d.robodk     ?? null,
                    timestamp:  d.timestamp  ?? null,
                });
                setStatus("Online");
            } else {
                setStatus("Offline");
            }
        } catch (err) {
            console.error("Polling error:", err);
            setStatus("Offline");
        }
    }, []);

    // =====================================================
    // START / STOP MONITORING
    // =====================================================
    const startMonitoring = () => {
        setIsMonitoring(true);
        fetchLive();
        pollingRef.current = setInterval(fetchLive, 500);
    };

    const stopMonitoring = async () => {
        clearInterval(pollingRef.current);
        setIsMonitoring(false);
        setStatus("Offline");
        setSensor({
            f1: 0, f2: 0, ax: 0, ay: 0, az: 0,
            gesture: "-", prediction: -1, robodk: null, timestamp: null,
        });

        try {
            await fetch("/api/sensor/reset", { method: "POST" });
        } catch (err) {
            console.error("Reset error:", err);
        }
    };

    useEffect(() => {
        return () => clearInterval(pollingRef.current);
    }, []);

    // =====================================================
    // GESTURE DISPLAY
    // =====================================================
    const gestureIcon  = GESTURE_ICONS[sensor.gesture] ?? "❓";
    const gestureLabel = sensor.gesture !== "-" ? sensor.gesture : "Menunggu data...";

    // =====================================================
    // RENDER
    // =====================================================
    return (
        <div className="p-8 bg-slate-100 min-h-screen">

            {/* HEADER */}
            <div className="mb-8">
                <h1 className="text-4xl font-bold text-cyan-700">
                    Smart Glove Monitoring
                </h1>
                <p className="text-gray-500 mt-1">
                    Monitoring realtime sensor ESP32 via KNN Classification
                </p>
            </div>

            {/* TOMBOL START / STOP */}
            <div className="flex gap-4 mb-6">
                {!isMonitoring ? (
                    <button
                        onClick={startMonitoring}
                        className="px-6 py-3 bg-cyan-600 text-white rounded-xl font-semibold shadow-md"
                    >
                        ▶ Start Monitoring
                    </button>
                ) : (
                    <button
                        onClick={stopMonitoring}
                        className="px-6 py-3 bg-red-500 text-white rounded-xl font-semibold shadow-md"
                    >
                        ■ Stop Monitoring
                    </button>
                )}
            </div>

            {/* STATUS PANEL */}
            <div className="bg-white rounded-2xl shadow-lg p-5 mb-6">
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                        <h2 className="text-xl font-bold">Device Status</h2>
                        <p className="text-gray-400 text-sm mt-1">
                            {sensor.timestamp
                                ? `Update terakhir: ${sensor.timestamp}`
                                : "Belum ada data masuk"}
                        </p>
                    </div>
                    <div className="flex gap-3">
                        <span className={`px-4 py-1 rounded-full font-bold text-sm ${
                            status === "Online"
                                ? "bg-green-100 text-green-700"
                                : "bg-red-100 text-red-700"
                        }`}>
                            ESP32: {status}
                        </span>
                        <span className={`px-4 py-1 rounded-full font-bold text-sm ${
                            flaskOnline
                                ? "bg-blue-100 text-blue-700"
                                : "bg-orange-100 text-orange-700"
                        }`}>
                            Flask KNN: {flaskOnline ? "Online" : "Offline"}
                        </span>
                    </div>
                </div>
            </div>

            {/* SENSOR VALUE CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5 mb-8">
                {[
                    { title: "Flex Sensor 1 (F1)", value: sensor.f1, unit: "ADC" },
                    { title: "Flex Sensor 2 (F2)", value: sensor.f2, unit: "ADC" },
                    { title: "MPU AX",             value: sensor.ax, unit: "raw" },
                    { title: "MPU AY",             value: sensor.ay, unit: "raw" },
                    { title: "MPU AZ",             value: sensor.az, unit: "raw" },
                ].map((item, idx) => (
                    <div
                        key={idx}
                        className="bg-white rounded-2xl shadow-lg p-6 border-b-4 border-cyan-600"
                    >
                        <h3 className="text-gray-500 font-medium text-sm">
                            {item.title}
                        </h3>
                        <p className="text-4xl font-bold text-cyan-700 mt-3">
                            {item.value}
                        </p>
                        <p className="text-gray-400 text-xs mt-1">{item.unit}</p>
                    </div>
                ))}
            </div>

            {/* GESTURE DETECTION PANEL */}
            <div className="bg-white rounded-2xl shadow-lg p-8 text-center">
                <h2 className="text-2xl font-bold text-cyan-700 mb-2">
                    Gesture Detection
                </h2>
                <p className="text-gray-400 text-sm mb-6">
                    Hasil klasifikasi KNN realtime
                </p>

                <div className="text-8xl mb-4">
                    {sensor.gesture !== "-" ? gestureIcon : "⏳"}
                </div>

                <div className={`text-3xl font-bold mb-2 ${
                    sensor.gesture !== "-" ? "text-cyan-700" : "text-gray-400"
                }`}>
                    {gestureLabel}
                </div>

                {sensor.prediction >= 0 && (
                    <div className="text-gray-400 text-sm mt-1">
                        Label: {sensor.prediction}
                    </div>
                )}

                {/* ROBODK STATUS PANEL */}
                {sensor.robodk && (
                    <div className={`mt-6 px-4 py-3 rounded-xl text-sm border text-left ${
                        sensor.robodk.success
                            ? "bg-green-50 border-green-200 text-green-700"
                            : "bg-red-50 border-red-200 text-red-700"
                    }`}>
                        {sensor.robodk.success ? (
                            <>
                                ✅ {sensor.robodk.skipped
                                    ? "Gestur sudah dieksekusi sebelumnya"
                                    : sensor.robodk.message}
                            </>
                        ) : (
                            <>
                                ⚠️ {sensor.robodk.error}
                                {sensor.robodk.current_state && (
                                    <span className="block text-xs mt-1 opacity-75">
                                        Status robot saat ini: {sensor.robodk.current_state}
                                    </span>
                                )}
                            </>
                        )}
                    </div>
                )}

                {/* Peringatan Flask offline */}
                {isMonitoring && !flaskOnline && (
                    <div className="mt-6 px-4 py-3 bg-orange-50 border border-orange-200 rounded-xl text-orange-600 text-sm">
                        ⚠️ Flask KNN tidak terdeteksi. Pastikan{" "}
                        <code className="font-mono bg-orange-100 px-1 rounded">
                            receiver.py
                        </code>{" "}
                        sudah dijalankan di port 5000.
                    </div>
                )}
            </div>
        </div>
    );
}