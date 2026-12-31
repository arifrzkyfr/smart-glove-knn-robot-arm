import { useState } from "react";
import * as XLSX from "xlsx";

// ============================
// Hooks
// ============================

import useMonitoring from "../hooks/useMonitoring";
import useRecording  from "../hooks/useRecording";
import useDataset    from "../hooks/useDataset";

// ============================
// Components
// ============================

import StatusCard      from "../components/StatusCard";
import LiveSensor      from "../components/LiveSensor";
import Recorder        from "../components/Recorder";
import DatasetProgress from "../components/DatasetProgress";
import DatasetTable    from "../components/DatasetTable";
import DetailModal     from "../components/DetailModal";
import TrainModal      from "../components/TrainModal";

// ============================
// API
// ============================

import { trainModel, getAllSamples } from "../services/gestureApi";

// =====================================================
// KONSTANTA
// =====================================================

const MIN_SAMPLE = 30;

const GESTURES = [
    "open_hand",
    "close_hand",
    "half_close",
    "tilt_left",
    "tilt_right",
];

const GESTURE_INFO = {
    open_hand:  { icon: "🖐", title: "Tangan Terbuka",  desc: "Buka seluruh jari." },
    close_hand: { icon: "✊", title: "Menggenggam",      desc: "Tekuk seluruh jari." },
    half_close: { icon: "👌", title: "Setengah Tekuk",  desc: "Tekuk sebagian jari." },
    tilt_left:  { icon: "👈", title: "Miring Kiri",     desc: "Miringkan tangan ke kiri." },
    tilt_right: { icon: "👉", title: "Miring Kanan",    desc: "Miringkan tangan ke kanan." },
};

// =====================================================
// COMPONENT
// =====================================================

export default function Gestur() {

    // =====================================================
    // FORM STATE
    // =====================================================

    const [profileName,  setProfileName]  = useState("");
    const [gestureLabel, setGestureLabel] = useState("open_hand");
    const [message,      setMessage]      = useState("");
    const [isExporting,  setIsExporting]  = useState(false);

    // =====================================================
    // MODAL STATE
    // =====================================================

    const [showModal,   setShowModal]   = useState(false);
    const [isSaving,    setIsSaving]    = useState(false);
    const [trainResult, setTrainResult] = useState(null);

    // =====================================================
    // HOOKS
    // =====================================================

    const {
        recording,
        recordCount,
        datasetBuffer,
        recordingRef,
        addSample,
        toggleRecording,
        resetDataset,
    } = useRecording();

    const {
        sensor,
        prediction,
        espStatus,
        flaskOnline,
        chartData,
        isMonitoring,
        startMonitoring,
        stopMonitoring,
    } = useMonitoring(recordingRef, addSample, profileName, gestureLabel);

    const {
        loading,
        profiles,
        samples,
        selectedProfile,
        totalDataset,
        gestureStats,
        progressDataset,
        storeDataset,
        removeDataset,
        openDetail,
        closeDetail,
    } = useDataset();

    // =====================================================
    // RECORD TOGGLE
    // =====================================================

    const handleToggleRecording = async () => {
        const result = toggleRecording(profileName, espStatus, gestureLabel);

        // START
        if (result.action === "start") {
            setMessage(result.data.message);
            return;
        }

        // STOP — simpan ke DB
        const dataset = result.data;

        if (!dataset.length) {
            setMessage("⚠ Tidak ada data terekam.");
            return;
        }

        setMessage(`💾 Menyimpan ${dataset.length} sampel...`);

        const save = await storeDataset(profileName, gestureLabel, dataset);

        setMessage(save.success
            ? `✅ ${dataset.length} sampel "${gestureLabel}" berhasil disimpan!`
            : `❌ Gagal simpan: ${save.message}`
        );
    };

    // =====================================================
    // TRAIN KNN
    // =====================================================

    const handleTrainKNN = async () => {
        try {
            setShowModal(true);
            setIsSaving(true);
            setTrainResult(null);

            const result = await trainModel();

            if (result.success) {
                setTrainResult(result);
                setMessage(`✅ Training selesai! Akurasi: ${result.accuracy_percent}% (K=${result.k_value})`);
            } else {
                setMessage(`❌ Training gagal: ${result.message}`);
                setShowModal(false);
            }
        } catch (err) {
            console.error(err);
            setMessage("❌ Training error. Pastikan Flask berjalan.");
            setShowModal(false);
        } finally {
            setIsSaving(false);
        }
    };

    // =====================================================
    // EXPORT EXCEL
    // Mengambil semua sampel dari semua profile di database
    // =====================================================

    const exportExcel = async () => {
        if (profiles.length === 0) {
            setMessage("⚠ Tidak ada dataset di database.");
            return;
        }

        try {
            setIsExporting(true);
            setMessage("📥 Mengambil data dari database...");

            // Ambil semua sampel dari semua profile
            const allSamples = await getAllSamples(profiles);

            if (allSamples.length === 0) {
                setMessage("⚠ Dataset kosong.");
                return;
            }

            // Susun baris Excel
            const rows = allSamples.map((item, index) => ({
                No:          index + 1,
                Profile:     item.profile_name ?? "-",
                Gesture:     item.gesture_name ?? "-",
                "F1 (ADC)":  item.f1,
                "F2 (ADC)":  item.f2,
                AX:          item.ax,
                AY:          item.ay,
                AZ:          item.az,
                "F1 Norm":   item.f1_norm ?? "",
                "F2 Norm":   item.f2_norm ?? "",
                "AX Norm":   item.ax_norm ?? "",
                "AY Norm":   item.ay_norm ?? "",
                "AZ Norm":   item.az_norm ?? "",
            }));

            // Buat file Excel
            const ws = XLSX.utils.json_to_sheet(rows);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Dataset");

            const filename = `Dataset_SmartGlove_${new Date().toISOString().slice(0,10)}.xlsx`;
            XLSX.writeFile(wb, filename);

            setMessage(`✅ Export berhasil! ${allSamples.length} sampel → ${filename}`);

        } catch (err) {
            console.error(err);
            setMessage(`❌ Export gagal: ${err.message}`);
        } finally {
            setIsExporting(false);
        }
    };

    // =====================================================
    // DELETE PROFILE
    // =====================================================

    const deleteProfile = async (id) => {
        if (!window.confirm("Hapus dataset ini?")) return;
        const result = await removeDataset(id);
        setMessage(result.success
            ? "✅ Dataset berhasil dihapus."
            : `❌ Gagal hapus: ${result.message}`
        );
    };

    // =====================================================
    // DETAIL
    // =====================================================

    const viewSamples = async (profile) => {
        await openDetail(profile);
    };

    // =====================================================
    // RESET DATASET SEMENTARA
    // =====================================================

    const handleReset = () => {
        resetDataset();
        setMessage("🗑 Buffer rekaman dibersihkan.");
    };

    // =====================================================
    // FORMAT ANGKA
    // =====================================================

    const numberFormat = (n) => Number(n).toLocaleString("id-ID");

    // =====================================================
    // RENDER
    // =====================================================

    return (
        <div className="min-h-screen bg-slate-100 p-6">

            {/* HEADER */}
            <div className="bg-white rounded-2xl shadow-sm p-6 mb-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-800">
                            Smart Glove Dataset Recorder
                        </h1>
                        <p className="text-slate-500 mt-2">
                            Perekaman Dataset Gesture untuk Training KNN
                        </p>
                    </div>
                    <div className="text-right">
                        <p className="text-sm text-slate-400">Total Dataset</p>
                        <h2 className="text-4xl font-bold text-blue-600">
                            {numberFormat(totalDataset)}
                        </h2>
                    </div>
                </div>
            </div>

            {/* STATUS CARDS */}
            <StatusCard
                espStatus={espStatus}
                flaskOnline={flaskOnline}
                prediction={prediction}
                recordCount={recordCount}
            />

            {/* SENSOR + TUTORIAL + RECORDER */}
            <div className="grid grid-cols-3 gap-6 mb-6">

                {/* LIVE SENSOR */}
                <LiveSensor sensor={sensor} chartData={chartData} />

                {/* TUTORIAL */}
                <div className="bg-white rounded-xl shadow-sm p-5 text-center flex flex-col items-center justify-center">
                    <div className="text-7xl">
                        {GESTURE_INFO[gestureLabel].icon}
                    </div>
                    <h2 className="text-2xl font-bold mt-3">
                        {GESTURE_INFO[gestureLabel].title}
                    </h2>
                    <p className="text-slate-500 mt-2">
                        {GESTURE_INFO[gestureLabel].desc}
                    </p>
                </div>

                {/* RECORDER */}
                <Recorder
                    profileName={profileName}
                    setProfileName={setProfileName}
                    gestureLabel={gestureLabel}
                    setGestureLabel={setGestureLabel}
                    gestures={GESTURES}
                    recording={recording}
                    recordCount={recordCount}
                    isMonitoring={isMonitoring}
                    startMonitoring={startMonitoring}
                    stopMonitoring={stopMonitoring}
                    handleToggleRecording={handleToggleRecording}
                    handleTrainKNN={handleTrainKNN}
                    exportExcel={exportExcel}
                    resetDataset={handleReset}
                    loading={loading || isExporting}
                    message={message}
                />
            </div>

            {/* PROGRESS DATASET */}
            <DatasetProgress
                gestures={GESTURES}
                gestureInfo={GESTURE_INFO}
                gestureStats={gestureStats}
                progressDataset={progressDataset}
                minSample={MIN_SAMPLE}
            />

            {/* DATASET TABLE */}
            <DatasetTable
                profiles={profiles}
                viewSamples={viewSamples}
                deleteProfile={deleteProfile}
            />

            {/* DETAIL MODAL */}
            <DetailModal
                selectedProfile={selectedProfile}
                samples={samples}
                onClose={closeDetail}
            />

            {/* TRAIN MODAL */}
            <TrainModal
                showModal={showModal}
                isSaving={isSaving}
                trainResult={trainResult}
                onClose={() => setShowModal(false)}
            />
        </div>
    );
}