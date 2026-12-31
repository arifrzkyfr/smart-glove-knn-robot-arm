import React from "react";

export default function Recorder({

    profileName,
    setProfileName,

    gestureLabel,
    setGestureLabel,

    gestures,

    recording,
    recordCount,

    isMonitoring,

    startMonitoring,
    stopMonitoring,

    handleToggleRecording,

    handleTrainKNN,

    exportExcel,

    resetDataset,

    loading,

    message,

}) {

    return (

        <div className="bg-white rounded-xl shadow-sm p-5">

            <h2 className="font-bold mb-4">

                Recorder

            </h2>

            {/* ========================== */}
            {/* PROFILE */}
            {/* ========================== */}

            <input

                className="border rounded-lg w-full p-2 mb-3"

                placeholder="Nama Profile"

                value={profileName}

                onChange={(e)=>

                    setProfileName(e.target.value)

                }

            />

            {/* ========================== */}
            {/* GESTURE */}
            {/* ========================== */}

            <select

                className="border rounded-lg w-full p-2 mb-3"

                value={gestureLabel}

                onChange={(e)=>

                    setGestureLabel(e.target.value)

                }

            >

                {

                    gestures.map((gesture)=>(

                        <option

                            key={gesture}

                            value={gesture}

                        >

                            {gesture}

                        </option>

                    ))

                }

            </select>

            {/* ========================== */}
            {/* RECORD COUNTER */}
            {/* ========================== */}

            {

                recording && (

                    <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-3 text-center">

                        <h2 className="text-2xl font-bold text-red-600">

                            {recordCount}

                        </h2>

                        <p className="text-sm text-red-500">

                            Sampel Direkam

                        </p>

                    </div>

                )

            }

            {/* ========================== */}
            {/* MONITOR */}
            {/* ========================== */}

            <div className="grid grid-cols-2 gap-2 mb-3">

                {

                    !isMonitoring ? (

                        <button

                            onClick={startMonitoring}

                            className="bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg py-2 font-semibold"

                        >

                            ▶ Start

                        </button>

                    ) : (

                        <button

                            onClick={stopMonitoring}

                            className="bg-red-600 hover:bg-red-700 text-white rounded-lg py-2 font-semibold"

                        >

                            ■ Stop

                        </button>

                    )

                }

                <button

                    onClick={handleToggleRecording}

                    disabled={!isMonitoring}

                    className={`

                        rounded-lg

                        py-2

                        text-white

                        font-semibold

                        ${

                            recording

                                ? "bg-red-500 animate-pulse"

                                : "bg-blue-600 hover:bg-blue-700"

                        }

                    `}

                >

                    {

                        recording

                            ? "Stop Record"

                            : "Record"

                    }

                </button>

            </div>

            {/* ========================== */}
            {/* TRAIN */}
            {/* ========================== */}

            <button

                onClick={handleTrainKNN}

                disabled={loading}

                className="w-full bg-green-600 hover:bg-green-700 text-white rounded-lg py-2 mb-2"

            >

                ⚡ Train KNN

            </button>

            {/* ========================== */}
            {/* EXPORT */}
            {/* ========================== */}

            <button

                onClick={exportExcel}

                className="w-full bg-orange-500 hover:bg-orange-600 text-white rounded-lg py-2 mb-2"

            >

                📄 Export Excel

            </button>

            {/* ========================== */}
            {/* RESET */}
            {/* ========================== */}

            <button

                onClick={resetDataset}

                className="w-full bg-slate-600 hover:bg-slate-700 text-white rounded-lg py-2"

            >

                🗑 Reset Dataset

            </button>

            {/* ========================== */}
            {/* MESSAGE */}
            {/* ========================== */}

            {

                message && (

                    <div className="mt-4 bg-slate-100 rounded-lg p-3 text-sm">

                        {message}

                    </div>

                )

            }

        </div>

    );

}