import { useState, useEffect, useRef, useCallback } from "react";

import {
    getLiveSensor,
    getFlaskStatus,
} from "../services/gestureApi";

export default function useMonitoring(
    recordingRef,
    addSample,
    profileName,
    gestureLabel
) {
    // =====================================================
    // STATE
    // =====================================================

    const [sensor, setSensor] = useState({
        f1: 0, f2: 0,
        ax: 0, ay: 0, az: 0,
    });

    const [prediction, setPrediction] = useState("-");
    const [espStatus, setEspStatus]   = useState("Offline");
    const [flaskOnline, setFlaskOnline] = useState(false);
    const [chartData, setChartData]   = useState([]);
    const [isMonitoring, setIsMonitoring] = useState(false);

    const pollingRef = useRef(null);

    // =====================================================
    // CEK STATUS FLASK (setiap 5 detik, independen)
    // =====================================================

    const checkFlask = useCallback(async () => {
        try {
            const json = await getFlaskStatus();
            setFlaskOnline(json.flask_online === true);
        } catch {
            setFlaskOnline(false);
        }
    }, []);

    // =====================================================
    // FETCH SENSOR (polling 500ms)
    // =====================================================

    const fetchLive = useCallback(async () => {
        try {
            const json = await getLiveSensor();

            if (json.status !== "online" || !json.data) {
                setEspStatus("Offline");
                return;
            }

            const d = json.data;

            // ── Ambil nilai sensor raw ─────────────────
            const sensorData = {
                f1: Math.round(Number(d.raw?.f1 ?? 0)),
                f2: Math.round(Number(d.raw?.f2 ?? 0)),
                ax: Math.round(Number(d.raw?.ax ?? 0)),
                ay: Math.round(Number(d.raw?.ay ?? 0)),
                az: Math.round(Number(d.raw?.az ?? 0)),
            };

            setSensor(sensorData);

            // ✅ FIX: gesture ada di d.gesture, bukan d.filtered.gesture
            setPrediction(d.gesture ?? "-");

            setEspStatus("Online");
            setFlaskOnline(d.flask_online ?? false);

            // ── Update chart ───────────────────────────
            setChartData(prev => {
                const next = [
                    ...prev,
                    {
                        time: new Date().toLocaleTimeString(),
                        ...sensorData,
                    }
                ];
                return next.slice(-50);
            });

            // ── Auto record jika sedang recording ──────
            if (recordingRef.current) {
                addSample({
                    profile:      profileName,
                    label:        gestureLabel,
                    gesture_name: gestureLabel,
                    ...sensorData,
                    created_at: new Date().toLocaleTimeString(),
                });
            }

        } catch {
            setEspStatus("Offline");
        }
    }, [recordingRef, addSample, profileName, gestureLabel]);

    // =====================================================
    // START MONITORING
    // =====================================================

    const startMonitoring = () => {
        if (pollingRef.current) clearInterval(pollingRef.current);
        fetchLive();
        pollingRef.current = setInterval(fetchLive, 500);
        setIsMonitoring(true);
    };

    // =====================================================
    // STOP MONITORING
    // =====================================================

    const stopMonitoring = () => {
        if (pollingRef.current) clearInterval(pollingRef.current);
        pollingRef.current = null;
        setIsMonitoring(false);
        setEspStatus("Offline");
    };

    // =====================================================
    // FLASK CHECK — jalankan saat mount, poll tiap 5 detik
    // =====================================================

    useEffect(() => {
        checkFlask();
        const timer = setInterval(checkFlask, 5000);
        return () => clearInterval(timer);
    }, [checkFlask]);

    // =====================================================
    // CLEANUP
    // =====================================================

    useEffect(() => {
        return () => {
            if (pollingRef.current) clearInterval(pollingRef.current);
        };
    }, []);

    // =====================================================
    // RETURN
    // =====================================================

    return {
        sensor,
        prediction,
        espStatus,
        flaskOnline,
        chartData,
        isMonitoring,
        startMonitoring,
        stopMonitoring,
    };
}