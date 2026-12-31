import React from "react";

export default function DetailModal({ selectedProfile, samples, onClose }) {

    if (!selectedProfile) return null;

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl p-6 max-h-[85vh] flex flex-col">

                {/* HEADER */}
                <div className="flex justify-between items-center mb-5">
                    <div>
                        <h2 className="text-2xl font-bold">
                            Detail Dataset
                        </h2>
                        <p className="text-slate-500 mt-1">
                            {selectedProfile.profile?.name} —{" "}
                            <span className="capitalize font-medium text-indigo-600">
                                {selectedProfile.gesture_name?.replace("_", " ")}
                            </span>
                            {" "}({samples.length} sampel)
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg font-semibold"
                    >
                        Tutup
                    </button>
                </div>

                {/* TABLE */}
                <div className="overflow-auto flex-1">
                    {samples.length === 0 ? (
                        <div className="text-center py-12 text-slate-400">
                            Tidak ada sampel.
                        </div>
                    ) : (
                        <table className="w-full text-sm">
                            <thead className="bg-slate-50 sticky top-0">
                                <tr>
                                    <th className="p-3 text-left">No</th>
                                    <th className="p-3 text-left">F1 (ADC)</th>
                                    <th className="p-3 text-left">F2 (ADC)</th>
                                    <th className="p-3 text-left">AX</th>
                                    <th className="p-3 text-left">AY</th>
                                    <th className="p-3 text-left">AZ</th>
                                    <th className="p-3 text-left">F1 Norm</th>
                                    <th className="p-3 text-left">F2 Norm</th>
                                </tr>
                            </thead>
                            <tbody>
                                {samples.map((s, idx) => (
                                    <tr
                                        key={s.id ?? idx}
                                        className="border-t hover:bg-slate-50"
                                    >
                                        <td className="p-3 text-slate-400">{idx + 1}</td>
                                        <td className="p-3 font-mono">{s.f1}</td>
                                        <td className="p-3 font-mono">{s.f2}</td>
                                        <td className="p-3 font-mono">{s.ax}</td>
                                        <td className="p-3 font-mono">{s.ay}</td>
                                        <td className="p-3 font-mono">{s.az}</td>
                                        <td className="p-3 font-mono text-blue-600">
                                            {s.f1_norm ?? "-"}
                                        </td>
                                        <td className="p-3 font-mono text-blue-600">
                                            {s.f2_norm ?? "-"}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}