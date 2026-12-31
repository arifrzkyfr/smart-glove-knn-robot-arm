const API = "/api";

// =====================================================
// LIVE SENSOR
// =====================================================

export async function getLiveSensor() {
    const res = await fetch(`${API}/live`);
    return await res.json();
}

// =====================================================
// FLASK STATUS
// =====================================================

export async function getFlaskStatus() {
    const res = await fetch(`${API}/flask-status`);
    return await res.json();
}

// =====================================================
// PROFILE DATASET
// =====================================================

export async function getProfiles() {
    const res = await fetch(`${API}/gestures`);
    return await res.json();
}

// =====================================================
// SAMPLE DATASET (per profile)
// =====================================================

export async function getSamples(profileId) {
    const res = await fetch(`${API}/gestures/${profileId}/samples`);
    return await res.json();
}

// =====================================================
// SEMUA SAMPEL (untuk export Excel)
// =====================================================

export async function getAllSamples(profiles) {
    // Ambil sampel dari semua profile secara paralel
    const results = await Promise.all(
        profiles.map(async (profile) => {
            try {
                const json = await getSamples(profile.id);
                if (json.success && json.samples) {
                    return json.samples.map(s => ({
                        ...s,
                        profile_name: profile.profile?.name ?? "-",
                        gesture_name: profile.gesture_name,
                    }));
                }
                return [];
            } catch {
                return [];
            }
        })
    );

    // Gabungkan semua array sampel menjadi satu
    return results.flat();
}

// =====================================================
// SIMPAN DATASET
// =====================================================

export async function saveGesture(profileName, gestureName, samples) {
    const res = await fetch(`${API}/gestures`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            profile_name: profileName,
            gesture_name: gestureName,
            samples,
        }),
    });
    return await res.json();
}

// =====================================================
// HAPUS DATASET
// =====================================================

export async function deleteGesture(id) {
    const res = await fetch(`${API}/gestures/${id}`, {
        method: "DELETE",
    });
    return await res.json();
}

// =====================================================
// TRAIN KNN
// =====================================================

export async function trainModel() {
    const res = await fetch(`${API}/ai/analyze`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
    });
    return await res.json();
}