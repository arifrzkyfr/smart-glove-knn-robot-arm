import React from "react";

export default function TrainModal({

    showModal,

    isSaving,

    trainResult,

    onClose,

}) {

    if (!showModal) return null;

    return (

        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">

            <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl p-6">

                {/* HEADER */}

                <div className="flex justify-between items-center mb-5">

                    <h2 className="text-2xl font-bold">

                        Hasil Training KNN

                    </h2>

                    {!isSaving && (

                        <button

                            onClick={onClose}

                            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg"

                        >

                            Tutup

                        </button>

                    )}

                </div>

                {/* LOADING */}

                {

                    isSaving ? (

                        <div className="text-center py-12">

                            <div className="animate-spin text-5xl mb-4">

                                ⚙️

                            </div>

                            <h3 className="text-xl font-bold">

                                Training Model...

                            </h3>

                            <p className="text-slate-500 mt-2">

                                Mohon tunggu beberapa saat.

                            </p>

                        </div>

                    ) : (

                        trainResult && (

                            <div>

                                {/* Ringkasan */}

                                <div className="grid grid-cols-2 gap-5 mb-6">

                                    <div className="bg-green-50 rounded-xl p-5">

                                        <p className="text-slate-500">

                                            Accuracy

                                        </p>

                                        <h2 className="text-4xl font-bold text-green-600">

                                            {trainResult.accuracy_percent}%

                                        </h2>

                                    </div>

                                    <div className="bg-blue-50 rounded-xl p-5">

                                        <p className="text-slate-500">

                                            Nilai K

                                        </p>

                                        <h2 className="text-4xl font-bold text-blue-600">

                                            {trainResult.k_value}

                                        </h2>

                                    </div>

                                </div>

                                {/* Train Test */}

                                <div className="grid grid-cols-2 gap-5 mb-6">

                                    <div className="bg-slate-100 rounded-xl p-4">

                                        <p>

                                            Training Sample

                                        </p>

                                        <h2 className="text-2xl font-bold">

                                            {trainResult.train_samples}

                                        </h2>

                                    </div>

                                    <div className="bg-slate-100 rounded-xl p-4">

                                        <p>

                                            Testing Sample

                                        </p>

                                        <h2 className="text-2xl font-bold">

                                            {trainResult.test_samples}

                                        </h2>

                                    </div>

                                </div>

                                {/* Distribusi */}

                                {

                                    trainResult.gesture_distribution && (

                                        <div>

                                            <h3 className="font-bold mb-3">

                                                Distribusi Dataset

                                            </h3>

                                            {

                                                Object.entries(

                                                    trainResult.gesture_distribution

                                                ).map(([gesture,total])=>(

                                                    <div

                                                        key={gesture}

                                                        className="flex justify-between border-b py-2"

                                                    >

                                                        <span>

                                                            {gesture}

                                                        </span>

                                                        <span className="font-bold">

                                                            {total}

                                                        </span>

                                                    </div>

                                                ))

                                            }

                                        </div>

                                    )

                                }

                            </div>

                        )

                    )

                }

            </div>

        </div>

    );

}