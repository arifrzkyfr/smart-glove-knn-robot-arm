import { useState } from "react";

export default function SetupDevice() {
    // =====================================================
    // STATE
    // =====================================================
    const [bleStatus, setBleStatus]   = useState("Disconnected");
    const [bleDevice, setBleDevice]   = useState(null);
    const [bleChar, setBleChar]       = useState(null);
    const [ssid, setSsid]             = useState("");
    const [password, setPassword]     = useState("");
    const [apiUrl, setApiUrl]         = useState("http://192.168.x.x:8000/api/sensor/live");
    const [message, setMessage]       = useState("");
    const [isSending, setIsSending]   = useState(false);
    const [liveSerial, setLiveSerial] = useState(null);
    const [serialData, setSerialData] = useState([]);

    // BLE Service & Characteristic UUID ESP32
    // Sesuaikan dengan UUID di firmware ESP32
    const BLE_SERVICE_UUID = "12345678-1234-1234-1234-123456789012";
    const BLE_CHAR_UUID    = "87654321-4321-4321-4321-210987654321";

    // =====================================================
    // KONEKSI BLE
    // =====================================================
    const connectBLE = async () => {
        if (!("bluetooth" in navigator)) {
            setMessage("❌ Browser tidak mendukung Web Bluetooth. Gunakan Chrome.");
            return;
        }

        try {
            setMessage("🔍 Mencari perangkat BLE...");

            const device = await navigator.bluetooth.requestDevice({
                filters: [{ name: "SmartGlove" }],
                optionalServices: [BLE_SERVICE_UUID],
            });

            setBleDevice(device);
            setMessage("🔗 Menghubungkan...");

            const server  = await device.gatt.connect();
            const service = await server.getPrimaryService(BLE_SERVICE_UUID);
            const char    = await service.getCharacteristic(BLE_CHAR_UUID);

            setBleChar(char);
            setBleStatus("Connected");
            setMessage("✅ BLE terhubung! Silakan isi konfigurasi dan kirim.");

            device.addEventListener("gattserverdisconnected", () => {
                setBleStatus("Disconnected");
                setBleChar(null);
                setMessage("❌ BLE terputus.");
            });

        } catch (err) {
            setMessage(`❌ BLE Error: ${err.message}`);
            setBleStatus("Disconnected");
        }
    };

    const disconnectBLE = () => {
        if (bleDevice && bleDevice.gatt.connected) {
            bleDevice.gatt.disconnect();
        }
        setBleStatus("Disconnected");
        setBleChar(null);
        setMessage("BLE terputus.");
    };

    // =====================================================
    // KIRIM KONFIGURASI VIA BLE
    // Format: SSID|PASSWORD|API_URL
    // =====================================================
    const sendConfig = async () => {
        if (!ssid.trim())    return setMessage("❌ SSID tidak boleh kosong");
        if (!apiUrl.trim())  return setMessage("❌ API URL tidak boleh kosong");
        if (!bleChar)        return setMessage("❌ BLE belum terhubung");

        setIsSending(true);
        setMessage("📤 Mengirim konfigurasi...");

        try {
            const configStr = `${ssid}|${password}|${apiUrl}`;
            const encoder   = new TextEncoder();
            const data      = encoder.encode(configStr);

            await bleChar.writeValue(data);

            setMessage("✅ Konfigurasi berhasil dikirim ke ESP32!");
        } catch (err) {
            setMessage(`❌ Gagal kirim: ${err.message}`);
        } finally {
            setIsSending(false);
        }
    };

    // =====================================================
    // BACA DATA SERIAL (USB) — opsional untuk verifikasi
    // =====================================================
    const connectSerial = async () => {
        if (!("serial" in navigator)) {
            setMessage("❌ Web Serial tidak didukung. Gunakan Chrome.");
            return;
        }

        try {
            const port = await navigator.serial.requestPort();
            await port.open({ baudRate: 115200 });

            setLiveSerial(port);
            setMessage("✅ Serial terhubung. Membaca data...");

            const decoder   = new TextDecoderStream();
            port.readable.pipeTo(decoder.writable);
            const reader    = decoder.readable.getReader();
            let   buffer    = "";

            while (true) {
                const { value, done } = await reader.read();
                if (done) break;
                if (value) {
                    buffer += value;
                    const lines = buffer.split("\n");
                    buffer = lines.pop();
                    for (const line of lines) {
                        const clean = line.trim();
                        if (clean) {
                            setSerialData(prev => [
                                { time: new Date().toLocaleTimeString(), data: clean },
                                ...prev.slice(0, 49),
                            ]);
                        }
                    }
                }
            }
        } catch (err) {
            setMessage(`❌ Serial Error: ${err.message}`);
        }
    };

    // =====================================================
    // RENDER
    // =====================================================
    return (
        <div className="p-6 bg-slate-100 min-h-screen">

            {/* HEADER */}
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-cyan-700">Setup Device</h1>
                <p className="text-gray-500 mt-1">
                    Konfigurasi WiFi dan API URL pada ESP32 melalui koneksi BLE
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* PANEL KONFIGURASI BLE */}
                <div className="bg-white rounded-2xl shadow-lg p-6">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-lg font-bold text-slate-700">Konfigurasi ESP32</h2>
                        <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                            bleStatus === "Connected"
                                ? "bg-green-100 text-green-700"
                                : "bg-red-100 text-red-700"
                        }`}>
                            {bleStatus}
                        </span>
                    </div>

                    {/* Tombol BLE */}
                    <div className="flex gap-3 mb-6">
                        <button
                            onClick={connectBLE}
                            disabled={bleStatus === "Connected"}
                            className="flex-1 py-2 bg-cyan-600 disabled:opacity-40 text-white rounded-lg font-semibold text-sm"
                        >
                            🔵 Hubungkan BLE
                        </button>
                        <button
                            onClick={disconnectBLE}
                            disabled={bleStatus !== "Connected"}
                            className="flex-1 py-2 bg-red-500 disabled:opacity-40 text-white rounded-lg font-semibold text-sm"
                        >
                            Putus BLE
                        </button>
                    </div>

                    {/* Form Konfigurasi */}
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-600 mb-1">
                                WiFi SSID
                            </label>
                            <input
                                type="text"
                                placeholder="Nama WiFi"
                                value={ssid}
                                onChange={e => setSsid(e.target.value)}
                                className="w-full border rounded-lg px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-600 mb-1">
                                Password WiFi
                            </label>
                            <input
                                type="password"
                                placeholder="Password WiFi"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                className="w-full border rounded-lg px-3 py-2 text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-600 mb-1">
                                API URL (Laravel)
                            </label>
                            <input
                                type="text"
                                placeholder="http://192.168.x.x:8000/api/sensor/live"
                                value={apiUrl}
                                onChange={e => setApiUrl(e.target.value)}
                                className="w-full border rounded-lg px-3 py-2 text-sm font-mono"
                            />
                            <p className="text-xs text-slate-400 mt-1">
                                Endpoint POST yang menerima data sensor dari ESP32
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={sendConfig}
                        disabled={bleStatus !== "Connected" || isSending}
                        className="mt-6 w-full py-3 bg-green-600 disabled:opacity-40 text-white rounded-lg font-semibold"
                    >
                        {isSending ? "📤 Mengirim..." : "💾 Simpan Konfigurasi ke ESP32"}
                    </button>

                    {message && (
                        <div className="mt-4 p-3 bg-slate-50 rounded-lg text-sm text-slate-700 border">
                            {message}
                        </div>
                    )}
                </div>

                {/* PANEL INFORMASI DEVICE */}
                <div className="space-y-4">
                    <div className="bg-white rounded-2xl shadow-lg p-6">
                        <h3 className="text-lg font-bold text-slate-700 mb-4">Informasi Device</h3>
                        <div className="space-y-3 text-sm">
                            {[
                                { label: "Device Name",     value: "SmartGlove" },
                                { label: "Mikrokontroler",  value: "ESP32 WiFi" },
                                { label: "Komunikasi",      value: "BLE + WiFi HTTP POST" },
                                { label: "Sensor",          value: "Flex x2 + MPU6050" },
                                { label: "Baud Rate (USB)", value: "115200" },
                                { label: "Interval Kirim",  value: "200ms" },
                            ].map(item => (
                                <div key={item.label} className="flex justify-between border-b pb-2">
                                    <span className="text-slate-500">{item.label}</span>
                                    <span className="font-medium text-slate-700">{item.value}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Verifikasi via USB Serial */}
                    <div className="bg-white rounded-2xl shadow-lg p-6">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-bold text-slate-700">
                                Verifikasi via USB Serial
                            </h3>
                            <button
                                onClick={connectSerial}
                                className="text-xs px-3 py-1 bg-slate-700 text-white rounded-lg"
                            >
                                Buka Serial
                            </button>
                        </div>
                        <p className="text-xs text-slate-400 mb-3">
                            Opsional — untuk memverifikasi data sensor langsung dari USB
                        </p>
                        <div className="bg-slate-900 rounded-lg p-3 h-36 overflow-y-auto font-mono text-xs text-green-400">
                            {serialData.length === 0 ? (
                                <span className="text-slate-500">Belum ada data serial...</span>
                            ) : (
                                serialData.map((d, i) => (
                                    <div key={i}>
                                        <span className="text-slate-500">[{d.time}]</span>{" "}
                                        {d.data}
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}