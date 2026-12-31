import React from "react";

export default function StatusCard({

    espStatus,

    flaskOnline,

    prediction,

    recordCount,

}) {

    const espColor =
        espStatus === "Online"
            ? "text-green-600"
            : "text-red-600";

    const flaskColor =
        flaskOnline
            ? "text-green-600"
            : "text-red-600";

    return (

        <div className="grid grid-cols-4 gap-5 mb-6">

            {/* ESP */}

            <div className="bg-white rounded-xl shadow-sm p-5">

                <p className="text-sm text-slate-500">

                    ESP32

                </p>

                <h2 className={`text-2xl font-bold ${espColor}`}>

                    {espStatus}

                </h2>

            </div>

            {/* Flask */}

            <div className="bg-white rounded-xl shadow-sm p-5">

                <p className="text-sm text-slate-500">

                    Flask API

                </p>

                <h2 className={`text-2xl font-bold ${flaskColor}`}>

                    {flaskOnline ? "Online" : "Offline"}

                </h2>

            </div>

            {/* Gesture */}

            <div className="bg-white rounded-xl shadow-sm p-5">

                <p className="text-sm text-slate-500">

                    Prediksi Gesture

                </p>

                <h2 className="text-xl font-bold text-indigo-600">

                    {prediction}

                </h2>

            </div>

            {/* Sampel */}

            <div className="bg-white rounded-xl shadow-sm p-5">

                <p className="text-sm text-slate-500">

                    Sampel Direkam

                </p>

                <h2 className="text-3xl font-bold text-emerald-600">

                    {recordCount}

                </h2>

            </div>

        </div>

    );

}