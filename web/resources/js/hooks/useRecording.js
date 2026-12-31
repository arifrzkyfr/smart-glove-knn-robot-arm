import { useState, useRef } from "react";

export default function useRecording() {

    const [recording, setRecording] = useState(false);

    const [recordCount, setRecordCount] = useState(0);

    const [tempDataset, setTempDataset] = useState([]);

    const datasetBuffer = useRef([]);

    const recordingRef = useRef(false);

    // =====================================================
    // START RECORDING
    // =====================================================

    const startRecording = (profileName, espStatus, gestureLabel) => {

        if (!profileName.trim()) {

            return {
                success: false,
                message: "Masukkan nama profile."
            };

        }

        if (espStatus !== "Online") {

            return {
                success: false,
                message: "ESP32 belum Online."
            };

        }

        datasetBuffer.current = [];

        setRecordCount(0);

        setRecording(true);

        recordingRef.current = true;

        return {
            success: true,
            message: `Recording ${gestureLabel}...`
        };

    };

    // =====================================================
    // STOP RECORDING
    // =====================================================

    const stopRecording = () => {

        recordingRef.current = false;

        setRecording(false);

        if (datasetBuffer.current.length > 0) {

            setTempDataset(prev => [

                ...prev,

                ...datasetBuffer.current

            ]);

        }

        return datasetBuffer.current;

    };

    // =====================================================
    // TAMBAH SAMPLE
    // =====================================================

    const addSample = (sample) => {

        if (!recordingRef.current) return;

        datasetBuffer.current.push({

            id: Date.now() + Math.random(),

            ...sample,

        });

        setRecordCount(datasetBuffer.current.length);

    };

    // =====================================================
    // RESET
    // =====================================================

    const resetDataset = () => {

        datasetBuffer.current = [];

        setTempDataset([]);

        setRecordCount(0);

    };

    // =====================================================
    // TOGGLE
    // =====================================================

    const toggleRecording = (
        profileName,
        espStatus,
        gestureLabel
    ) => {

        if (recording) {

            return {

                action: "stop",

                data: stopRecording(),

            };

        }

        return {

            action: "start",

            data: startRecording(
                profileName,
                espStatus,
                gestureLabel
            )

        };

    };

    return {

        recording,

        recordCount,

        tempDataset,

        datasetBuffer,

        recordingRef,

        addSample,

        startRecording,

        stopRecording,

        toggleRecording,

        resetDataset,

    };

}