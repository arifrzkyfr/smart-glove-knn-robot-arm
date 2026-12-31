import React from "react";

export default function DatasetProgress({

    gestures,

    gestureInfo,

    gestureStats,

    progressDataset,

    minSample,

}) {

    return (

        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">

            <h2 className="font-bold text-lg mb-5">

                Progress Dataset

            </h2>

            <div className="grid grid-cols-5 gap-5">

                {

                    gestures.map((gesture) => {

                        const total = gestureStats[gesture] || 0;

                        const progress = progressDataset[gesture] || 0;

                        const completed = total >= minSample;

                        return (

                            <div
                                key={gesture}
                                className="border rounded-xl p-4 hover:shadow-md transition"
                            >

                                {/* Icon */}

                                <div className="text-center text-4xl">

                                    {gestureInfo[gesture]?.icon}

                                </div>

                                {/* Nama */}

                                <h3 className="text-center mt-3 font-semibold capitalize">

                                    {gesture.replace("_", " ")}

                                </h3>

                                {/* Counter */}

                                <p className="text-center mt-2 text-sm">

                                    <span className="font-bold">

                                        {total}

                                    </span>

                                    {" / "}

                                    {minSample}

                                </p>

                                {/* Progress */}

                                <div className="bg-slate-200 rounded-full h-2 mt-3">

                                    <div

                                        className={`

                                            h-2 rounded-full transition-all

                                            ${

                                                completed

                                                ? "bg-green-500"

                                                : "bg-yellow-500"

                                            }

                                        `}

                                        style={{

                                            width: `${progress}%`

                                        }}

                                    />

                                </div>

                                {/* Status */}

                                <div className="mt-3 text-center">

                                    {

                                        completed ? (

                                            <span className="text-green-600 text-sm font-semibold">

                                                ✅ Siap

                                            </span>

                                        ) : (

                                            <span className="text-orange-500 text-sm">

                                                Kurang {minSample - total}

                                            </span>

                                        )

                                    }

                                </div>

                            </div>

                        );

                    })

                }

            </div>

        </div>

    );

}