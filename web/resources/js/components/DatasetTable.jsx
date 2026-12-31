import React from "react";

export default function DatasetTable({

    profiles,

    viewSamples,

    deleteProfile,

}) {

    return (

        <div className="bg-white rounded-xl shadow-sm p-6">

            <div className="flex justify-between mb-5">

                <h2 className="font-bold text-lg">

                    Dataset Tersimpan

                </h2>

                <span className="text-slate-500">

                    {profiles.length} Profile

                </span>

            </div>

            <div className="overflow-x-auto">

                <table className="min-w-full">

                    <thead>

                        <tr className="border-b bg-slate-50">

                            <th className="p-3 text-left">

                                Profile

                            </th>

                            <th className="p-3 text-left">

                                Gesture

                            </th>

                            <th className="p-3 text-center">

                                Sample

                            </th>

                            <th className="p-3 text-center">

                                Aksi

                            </th>

                        </tr>

                    </thead>

                    <tbody>

                        {

                            profiles.length === 0 ? (

                                <tr>

                                    <td

                                        colSpan={4}

                                        className="text-center py-10 text-slate-400"

                                    >

                                        Belum ada dataset.

                                    </td>

                                </tr>

                            ) : (

                                profiles.map((item)=>(

                                    <tr

                                        key={item.id}

                                        className="border-b hover:bg-slate-50"

                                    >

                                        <td className="p-3">

                                            {item.profile?.name}

                                        </td>

                                        <td className="p-3 capitalize">

                                            {item.gesture_name.replace("_"," ")}

                                        </td>

                                        <td className="p-3 text-center">

                                            <span className="font-semibold">

                                                {item.total_sample}

                                            </span>

                                        </td>

                                        <td className="p-3">

                                            <div className="flex justify-center gap-2">

                                                <button

                                                    onClick={()=>viewSamples(item)}

                                                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"

                                                >

                                                    Detail

                                                </button>

                                                <button

                                                    onClick={()=>deleteProfile(item.id)}

                                                    className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded"

                                                >

                                                    Hapus

                                                </button>

                                            </div>

                                        </td>

                                    </tr>

                                ))

                            )

                        }

                    </tbody>

                </table>

            </div>

        </div>

    );

}