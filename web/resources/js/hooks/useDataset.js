import { useState, useEffect, useCallback, useMemo } from "react";

import {
    getProfiles,
    getSamples,
    saveGesture,
    deleteGesture,
} from "../services/gestureApi";

const MIN_SAMPLE = 30;

const GESTURES = [
    "open_hand",
    "close_hand",
    "half_close",
    "tilt_left",
    "tilt_right",
];

export default function useDataset() {

    // ==========================================
    // STATE
    // ==========================================

    const [profiles, setProfiles] = useState([]);

    const [samples, setSamples] = useState([]);

    const [selectedProfile, setSelectedProfile] = useState(null);

    const [loading, setLoading] = useState(false);

    // ==========================================
    // LOAD PROFILE
    // ==========================================

    const loadProfiles = useCallback(async () => {

        try {

            setLoading(true);

            const json = await getProfiles();

            if (json.success) {

                setProfiles(json.profiles);

            }

        } catch (err) {

            console.error(err);

        } finally {

            setLoading(false);

        }

    }, []);

    // ==========================================
    // LOAD SAMPLE
    // ==========================================

    const loadSamples = useCallback(async (profileId) => {

        try {

            setLoading(true);

            const json = await getSamples(profileId);

            if (json.success) {

                setSamples(json.samples);

            }

        } catch (err) {

            console.error(err);

        } finally {

            setLoading(false);

        }

    }, []);

    // ==========================================
    // SIMPAN DATASET
    // ==========================================

    const storeDataset = async (

        profileName,

        gestureName,

        dataset

    ) => {

        try {

            setLoading(true);

            const json = await saveGesture(

                profileName,

                gestureName,

                dataset

            );

            if (json.success) {

                await loadProfiles();

            }

            return json;

        } catch (err) {

            console.error(err);

            return {

                success: false,

                message: err.message,

            };

        } finally {

            setLoading(false);

        }

    };

    // ==========================================
    // HAPUS DATASET
    // ==========================================

    const removeDataset = async (id) => {

        try {

            setLoading(true);

            const json = await deleteGesture(id);

            if (json.success) {

                await loadProfiles();

                setSelectedProfile(null);

                setSamples([]);

            }

            return json;

        } catch (err) {

            console.error(err);

            return {

                success: false,

                message: err.message,

            };

        } finally {

            setLoading(false);

        }

    };

    // ==========================================
    // BUKA DETAIL
    // ==========================================

    const openDetail = async (profile) => {

        setSelectedProfile(profile);

        await loadSamples(profile.id);

    };

    // ==========================================
    // TUTUP DETAIL
    // ==========================================

    const closeDetail = () => {

        setSelectedProfile(null);

        setSamples([]);

    };

    // ==========================================
    // TOTAL DATASET
    // ==========================================

    const totalDataset = useMemo(() => {

        return profiles.reduce(

            (sum, item) =>

                sum + item.total_sample,

            0

        );

    }, [profiles]);

    // ==========================================
    // STATISTIK GESTURE
    // ==========================================

    const gestureStats = useMemo(() => {

        const stats = {};

        GESTURES.forEach((gesture) => {

            stats[gesture] = profiles

                .filter(

                    item => item.gesture_name === gesture

                )

                .reduce(

                    (sum, item) =>

                        sum + item.total_sample,

                    0

                );

        });

        return stats;

    }, [profiles]);

    // ==========================================
    // PROGRESS
    // ==========================================

    const progressDataset = useMemo(() => {

        const progress = {};

        GESTURES.forEach((gesture) => {

            const total = gestureStats[gesture] || 0;

            progress[gesture] = Math.min(

                100,

                (total / MIN_SAMPLE) * 100

            );

        });

        return progress;

    }, [gestureStats]);

    // ==========================================
    // LOAD PERTAMA
    // ==========================================

    useEffect(() => {

        loadProfiles();

    }, [loadProfiles]);

    // ==========================================
    // RETURN
    // ==========================================

    return {

        loading,

        profiles,

        samples,

        selectedProfile,

        totalDataset,

        gestureStats,

        progressDataset,

        loadProfiles,

        loadSamples,

        storeDataset,

        removeDataset,

        openDetail,

        closeDetail,

    };

}