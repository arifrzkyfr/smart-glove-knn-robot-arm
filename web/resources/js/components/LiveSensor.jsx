import React from "react";

export default function LiveSensor({

    sensor,

    chartData,

}) {

    return (

        <div className="bg-white rounded-xl shadow-sm p-5">

            <h2 className="font-bold mb-5">

                Live Sensor

            </h2>

            {/* ============================ */}
            {/* FLEX SENSOR 1 */}
            {/* ============================ */}

            <div className="flex justify-between py-3 border-b">

                <span className="text-slate-500">

                    Flex Sensor 1

                </span>

                <span className="font-bold">

                    {sensor.f1}

                </span>

            </div>

            {/* ============================ */}

            <div className="flex justify-between py-3 border-b">

                <span className="text-slate-500">

                    Flex Sensor 2

                </span>

                <span className="font-bold">

                    {sensor.f2}

                </span>

            </div>

            {/* ============================ */}

            <div className="flex justify-between py-3 border-b">

                <span className="text-slate-500">

                    Accelerometer X

                </span>

                <span className="font-bold">

                    {sensor.ax}

                </span>

            </div>

            {/* ============================ */}

            <div className="flex justify-between py-3 border-b">

                <span className="text-slate-500">

                    Accelerometer Y

                </span>

                <span className="font-bold">

                    {sensor.ay}

                </span>

            </div>

            {/* ============================ */}

            <div className="flex justify-between py-3">

                <span className="text-slate-500">

                    Accelerometer Z

                </span>

                <span className="font-bold">

                    {sensor.az}

                </span>

            </div>

        </div>

    );

}