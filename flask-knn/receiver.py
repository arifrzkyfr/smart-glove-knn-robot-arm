from flask import Flask, request, jsonify
from flask_cors import CORS

import numpy as np
import pandas as pd
import joblib
import os

from sklearn.neighbors import KNeighborsClassifier
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score, cross_val_predict
from sklearn.metrics import accuracy_score, confusion_matrix, classification_report

# =====================================================
# FLASK APP
# =====================================================

app = Flask(__name__)
CORS(app)

# =====================================================
# PARAMETER KALIBRASI MIN-MAX
# 
# PENTING: Parameter ini DIPERBARUI dari kalibrasi awal
# (Tabel 3.12 draft skripsi, berbasis data profil "arif").
# Data profil arif sudah tidak ada di database — sistem
# sekarang berjalan dengan data profil "Budi". Rentang di
# bawah dihitung dari nilai mentah aktual profil Budi,
# ditambah margin ±5% agar tidak terjadi clamp ke 0/1
# untuk variasi kecil di masa depan.
# =====================================================

CALIB_PARAMS = {
    "f1": {"min": 310,    "max": 855},
    "f2": {"min": 505,    "max": 965},
    "ax": {"min": -16384, "max": 16384},
    "ay": {"min": -16384, "max": 16384},
    "az": {"min": -16384, "max": 16384},
}

FEATURE_COLUMNS = ["f1_norm", "f2_norm", "ax_norm", "ay_norm", "az_norm"]

# =====================================================
# NILAI K PRODUKSI
#
# PENTING: Ditetapkan TETAP di K=5, berdasarkan hasil
# 5-fold cross-validation (endpoint /analyze-cv) yang
# menunjukkan performa stabil (mean accuracy 97.78-100%,
# std rendah) pada K=1 hingga K=5, dengan K=5 memberi
# hasil terbaik dan paling konsisten di seluruh fold.
#
# Model produksi TIDAK LAGI mencari K secara otomatis
# dari satu kali train_test_split acak (rawan overfit
# pada dataset unik yang kecil), melainkan menggunakan
# K tetap ini agar konsisten dengan hasil evaluasi CV.
# =====================================================

PRODUCTION_K = 5
CHOSEN_K     = PRODUCTION_K  # dipakai juga di /model-status

# =====================================================
# LABEL GESTURE
# =====================================================

GESTURE_LABELS = {
    0: "OPEN HAND",
    1: "CLOSE HAND",
    2: "HALF CLOSE",
    3: "TILT LEFT",
    4: "TILT RIGHT",
}

GESTURE_NAME_TO_LABEL = {
    "open_hand":  0,
    "close_hand": 1,
    "half_close": 2,
    "tilt_left":  3,
    "tilt_right": 4,
}

# =====================================================
# LOAD MODEL (jika sudah ada)
# =====================================================

MODEL_PATH  = "knn_gesture_model.pkl"
PARAMS_PATH = "knn_params.pkl"

model  = None
params = None

def load_model():
    global model, params
    if os.path.exists(MODEL_PATH) and os.path.exists(PARAMS_PATH):
        try:
            model  = joblib.load(MODEL_PATH)
            params = joblib.load(PARAMS_PATH)
            print("✅ Model loaded!")
            print_params()
        except Exception as e:
            print(f"⚠️ Gagal load model: {e}")
            model  = None
            params = None
    else:
        print("⚠️ Model belum ada. Silakan train dulu via /analyze")

def print_params():
    print("\n========== PARAMETER KALIBRASI ==========")
    for key, val in CALIB_PARAMS.items():
        print(f"  {key.upper()} : {val['min']} - {val['max']}")
    print(f"  K PRODUKSI : {PRODUCTION_K}")
    print("==========================================\n")

load_model()

# =====================================================
# LIVE DATA STORAGE
# =====================================================

latest_data = {
    "f1": 0, "f2": 0,
    "ax": 0, "ay": 0, "az": 0,
    "gesture":    "-",
    "prediction": -1,
}

# =====================================================
# FUNGSI NORMALISASI MIN-MAX
# =====================================================

def normalize(value, vmin, vmax):
    if vmax == vmin:
        return 0.0
    result = (value - vmin) / (vmax - vmin)
    return round(max(0.0, min(1.0, result)), 4)

def normalize_sample(f1, f2, ax, ay, az):
    """Normalisasi 1 sampel → vektor fitur 5 dimensi untuk prediksi"""
    return np.array([[
        normalize(f1, CALIB_PARAMS["f1"]["min"], CALIB_PARAMS["f1"]["max"]),
        normalize(f2, CALIB_PARAMS["f2"]["min"], CALIB_PARAMS["f2"]["max"]),
        normalize(ax, CALIB_PARAMS["ax"]["min"], CALIB_PARAMS["ax"]["max"]),
        normalize(ay, CALIB_PARAMS["ay"]["min"], CALIB_PARAMS["ay"]["max"]),
        normalize(az, CALIB_PARAMS["az"]["min"], CALIB_PARAMS["az"]["max"]),
    ]])

def normalize_dataframe(df):
    """Normalisasi seluruh baris DataFrame"""
    df["f1_norm"] = df["f1"].apply(lambda x: normalize(x, CALIB_PARAMS["f1"]["min"], CALIB_PARAMS["f1"]["max"]))
    df["f2_norm"] = df["f2"].apply(lambda x: normalize(x, CALIB_PARAMS["f2"]["min"], CALIB_PARAMS["f2"]["max"]))
    df["ax_norm"] = df["ax"].apply(lambda x: normalize(x, CALIB_PARAMS["ax"]["min"], CALIB_PARAMS["ax"]["max"]))
    df["ay_norm"] = df["ay"].apply(lambda x: normalize(x, CALIB_PARAMS["ay"]["min"], CALIB_PARAMS["ay"]["max"]))
    df["az_norm"] = df["az"].apply(lambda x: normalize(x, CALIB_PARAMS["az"]["min"], CALIB_PARAMS["az"]["max"]))
    return df

# =====================================================
# FUNGSI STATISTIK
# =====================================================

def calc_avg(values):
    if len(values) == 0:
        return 0.0
    return round(float(np.mean(values)), 4)

def calc_std(values):
    if len(values) < 2:
        return 0.0
    return round(float(np.std(values)), 4)

# =====================================================
# ROOT
# =====================================================

@app.route("/")
def home():
    return jsonify({
        "status":       "running",
        "message":      "Flask KNN API Running",
        "model_loaded": model is not None,
        "k_value":      CHOSEN_K,
    })

# =====================================================
# PREDICT
# =====================================================

@app.route("/predict")
def predict():
    global latest_data

    if model is None:
        return jsonify({
            "success": False,
            "error":   "Model belum dilatih. Panggil /analyze terlebih dahulu.",
        }), 400

    try:
        f1 = float(request.args.get("f1"))
        f2 = float(request.args.get("f2"))
        ax = float(request.args.get("ax"))
        ay = float(request.args.get("ay"))
        az = float(request.args.get("az"))

        features   = normalize_sample(f1, f2, ax, ay, az)
        prediction = model.predict(features)[0]
        gesture    = GESTURE_LABELS[int(prediction)]

        latest_data = {
            "f1": f1, "f2": f2,
            "ax": ax, "ay": ay, "az": az,
            "gesture":    gesture,
            "prediction": int(prediction),
        }

        print(f"[PREDICT] F1={f1} F2={f2} AX={ax} AY={ay} AZ={az} → {gesture}")

        return jsonify({
            "success":    True,
            "f1": f1, "f2": f2,
            "ax": ax, "ay": ay, "az": az,
            "prediction": int(prediction),
            "gesture":    gesture,
        })

    except Exception as e:
        print(f"[ERROR /predict] {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 400

# =====================================================
# ANALYZE (TRAIN PRODUKSI)
# POST /analyze
#
# K TETAP di PRODUCTION_K (=5), TIDAK dicari otomatis
# dari single split. Evaluasi akurasi tetap dilaporkan
# dari train_test_split 80/20 sebagai gambaran cepat,
# TAPI angka yang dipakai untuk pelaporan resmi (BAB 4)
# harus diambil dari /analyze-cv, bukan endpoint ini.
# =====================================================

@app.route("/analyze", methods=["POST"])
def analyze():
    global model, params

    try:
        data     = request.get_json()
        profiles = data.get("profiles", [])

        if not profiles:
            return jsonify({"success": False, "error": "Profiles kosong"}), 400

        all_rows = []

        for profile in profiles:
            gesture_name = profile.get("gesture_name", "").lower().replace(" ", "_")

            if gesture_name not in GESTURE_NAME_TO_LABEL:
                continue

            label = GESTURE_NAME_TO_LABEL[gesture_name]

            for sample in profile.get("samples", []):
                all_rows.append({
                    "profile_id":   profile["id"],
                    "sample_id":    sample.get("id"),
                    "gesture_name": gesture_name,
                    "label":        label,
                    "f1":           float(sample["f1"]),
                    "f2":           float(sample["f2"]),
                    "ax":           float(sample["ax"]),
                    "ay":           float(sample["ay"]),
                    "az":           float(sample["az"]),
                })

        if not all_rows:
            return jsonify({"success": False, "error": "Tidak ada sampel valid"}), 400

        df = pd.DataFrame(all_rows)
        total_before = len(df)

        df = normalize_dataframe(df)

        profile_stats = {}

        for profile in profiles:
            gesture_name = profile.get("gesture_name", "").lower().replace(" ", "_")
            pid          = profile["id"]

            profile_df = df[df["profile_id"] == pid]

            if profile_df.empty:
                continue

            normalized_samples = []
            for _, row in profile_df.iterrows():
                normalized_samples.append({
                    "id":      int(row["sample_id"]) if pd.notna(row["sample_id"]) else None,
                    "f1_norm": row["f1_norm"],
                    "f2_norm": row["f2_norm"],
                    "ax_norm": row["ax_norm"],
                    "ay_norm": row["ay_norm"],
                    "az_norm": row["az_norm"],
                })

            profile_stats[pid] = {
                "avg_f1": calc_avg(profile_df["f1"].tolist()),
                "avg_f2": calc_avg(profile_df["f2"].tolist()),
                "avg_ax": calc_avg(profile_df["ax"].tolist()),
                "avg_ay": calc_avg(profile_df["ay"].tolist()),
                "avg_az": calc_avg(profile_df["az"].tolist()),

                "std_f1": calc_std(profile_df["f1"].tolist()),
                "std_f2": calc_std(profile_df["f2"].tolist()),
                "std_ax": calc_std(profile_df["ax"].tolist()),
                "std_ay": calc_std(profile_df["ay"].tolist()),
                "std_az": calc_std(profile_df["az"].tolist()),

                "min_f1": round(float(profile_df["f1_norm"].min()), 4),
                "max_f1": round(float(profile_df["f1_norm"].max()), 4),
                "min_f2": round(float(profile_df["f2_norm"].min()), 4),
                "max_f2": round(float(profile_df["f2_norm"].max()), 4),
                "min_ax": round(float(profile_df["ax_norm"].min()), 4),
                "max_ax": round(float(profile_df["ax_norm"].max()), 4),
                "min_ay": round(float(profile_df["ay_norm"].min()), 4),
                "max_ay": round(float(profile_df["ay_norm"].max()), 4),
                "min_az": round(float(profile_df["az_norm"].min()), 4),
                "max_az": round(float(profile_df["az_norm"].max()), 4),

                "normalized_samples": normalized_samples,
            }

        df_unique    = df.drop_duplicates(
            subset=["f1", "f2", "ax", "ay", "az"]
        ).reset_index(drop=True)
        total_unique = len(df_unique)

        print(f"[ANALYZE] Total: {total_before} | Unik: {total_unique}")

        X = df_unique[FEATURE_COLUMNS].values
        y = df_unique["label"].values

        # ── K TETAP, tidak dicari ulang ───────────────
        # PRODUCTION_K harus <= jumlah sampel unik terkecil per kelas,
        # kalau tidak sklearn akan error saat fit.
        best_k = PRODUCTION_K

        if total_unique < 10:
            X_train, X_test = X, X
            y_train, y_test = y, y
        else:
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=0.2, random_state=42, stratify=y,
            )

        # Jaga-jaga: kalau data unik sangat sedikit, K tidak boleh
        # melebihi jumlah sampel training yang tersedia
        best_k = min(best_k, len(X_train))

        print(f"[ANALYZE] K produksi (tetap): {best_k}")

        knn_final = KNeighborsClassifier(n_neighbors=best_k, metric="euclidean")
        knn_final.fit(X_train, y_train)

        y_pred   = knn_final.predict(X_test)
        accuracy = accuracy_score(y_test, y_pred)
        cm       = confusion_matrix(y_test, y_pred).tolist()
        report   = classification_report(
            y_test, y_pred,
            target_names=[GESTURE_LABELS[i] for i in sorted(GESTURE_LABELS.keys())],
            output_dict=True,
        )

        joblib.dump(knn_final,    MODEL_PATH)
        joblib.dump(CALIB_PARAMS, PARAMS_PATH)

        model  = knn_final
        params = CALIB_PARAMS

        print(f"[ANALYZE] Model disimpan → {MODEL_PATH}")

        gesture_distribution = {}
        for label_int, gesture_name in GESTURE_LABELS.items():
            count = int((df["label"] == label_int).sum())
            gesture_distribution[gesture_name] = count

        return jsonify({
            "success":               True,
            "message":               "Analisis dan training KNN berhasil (K tetap, ditentukan dari hasil cross-validation)",
            "k_value":               best_k,
            "accuracy":              round(float(accuracy), 4),
            "accuracy_percent":      round(float(accuracy) * 100, 2),
            "total_samples":         total_before,
            "unique_samples":        total_unique,
            "train_samples":         len(X_train),
            "test_samples":          len(X_test),
            "gesture_distribution":  gesture_distribution,
            "confusion_matrix":      cm,
            "classification_report": report,
            "calib_params":          CALIB_PARAMS,
            "profile_stats":         profile_stats,
            "note": "Untuk angka akurasi resmi laporan (BAB 4), gunakan hasil dari /analyze-cv, bukan accuracy_percent di sini (berbasis 1x split, hanya indikasi cepat).",
        })

    except Exception as e:
        print(f"[ANALYZE ERROR] {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500

# =====================================================
# ANALYZE DENGAN K-FOLD CROSS-VALIDATION
# POST /analyze-cv
#
# Dipakai untuk EVALUASI/PELAPORAN (BAB 4), bukan untuk
# mengganti model produksi yang dipakai /predict.
# =====================================================

@app.route("/analyze-cv", methods=["POST"])
def analyze_cv():
    try:
        data     = request.get_json()
        profiles = data.get("profiles", [])

        if not profiles:
            return jsonify({"success": False, "error": "Profiles kosong"}), 400

        all_rows = []
        for profile in profiles:
            gesture_name = profile.get("gesture_name", "").lower().replace(" ", "_")
            if gesture_name not in GESTURE_NAME_TO_LABEL:
                continue
            label = GESTURE_NAME_TO_LABEL[gesture_name]
            for sample in profile.get("samples", []):
                all_rows.append({
                    "label": label,
                    "f1": float(sample["f1"]), "f2": float(sample["f2"]),
                    "ax": float(sample["ax"]), "ay": float(sample["ay"]),
                    "az": float(sample["az"]),
                })

        if not all_rows:
            return jsonify({"success": False, "error": "Tidak ada sampel valid"}), 400

        df = pd.DataFrame(all_rows)
        df = normalize_dataframe(df)
        df_unique = df.drop_duplicates(subset=["f1","f2","ax","ay","az"]).reset_index(drop=True)

        X = df_unique[FEATURE_COLUMNS].values
        y = df_unique["label"].values

        label_counts = pd.Series(y).value_counts()
        min_class_count = int(label_counts.min())

        if min_class_count < 5:
            return jsonify({
                "success": False,
                "error": (
                    f"Kelas dengan sampel unik paling sedikit hanya punya "
                    f"{min_class_count} sampel, kurang dari k=5 fold yang dibutuhkan. "
                    f"Distribusi kelas: {label_counts.to_dict()}"
                ),
            }), 400

        n_folds = min(5, min_class_count)
        skf = StratifiedKFold(n_splits=n_folds, shuffle=True, random_state=42)

        k_cv_results = []
        best_k, best_mean_acc = 3, 0.0

        max_k = min(16, min_class_count)
        for k in range(1, max_k):
            knn = KNeighborsClassifier(n_neighbors=k, metric="euclidean")
            scores = cross_val_score(knn, X, y, cv=skf, scoring="accuracy")
            mean_acc = float(scores.mean())
            std_acc  = float(scores.std())
            k_cv_results.append({
                "k": k,
                "mean_accuracy": round(mean_acc, 4),
                "std_accuracy":  round(std_acc, 4),
                "fold_scores":   [round(float(s), 4) for s in scores],
            })
            if mean_acc > best_mean_acc:
                best_mean_acc = mean_acc
                best_k = k

        for r in k_cv_results:
            if r["mean_accuracy"] == best_mean_acc and r["k"] % 2 == 1:
                best_k = r["k"]
                break

        knn_best = KNeighborsClassifier(n_neighbors=best_k, metric="euclidean")
        y_pred_cv = cross_val_predict(knn_best, X, y, cv=skf)
        cm_cv = confusion_matrix(y, y_pred_cv).tolist()
        report_cv = classification_report(
            y, y_pred_cv,
            target_names=[GESTURE_LABELS[i] for i in sorted(GESTURE_LABELS.keys())],
            output_dict=True,
        )

        return jsonify({
            "success": True,
            "message": f"Evaluasi {n_folds}-fold cross-validation selesai",
            "n_folds": n_folds,
            "unique_samples": len(df_unique),
            "class_distribution": label_counts.to_dict(),
            "best_k": best_k,
            "best_mean_accuracy": round(best_mean_acc, 4),
            "best_mean_accuracy_percent": round(best_mean_acc * 100, 2),
            "k_cv_results": k_cv_results,
            "confusion_matrix_cv": cm_cv,
            "classification_report_cv": report_cv,
        })

    except Exception as e:
        print(f"[ANALYZE-CV ERROR] {str(e)}")
        return jsonify({"success": False, "error": str(e)}), 500

# =====================================================
# TRAIN (alias lama — TIDAK dipakai lagi untuk produksi,
# dipertahankan hanya untuk kompatibilitas jika ada
# pemanggil lama; tetap pakai pencarian K otomatis)
# =====================================================

@app.route("/train", methods=["POST"])
def train():
    global model, params

    try:
        data    = request.get_json()
        samples = data.get("samples", [])

        if not samples:
            return jsonify({"success": False, "error": "Dataset kosong"}), 400

        df = pd.DataFrame(samples)

        required_cols = ["f1", "f2", "ax", "ay", "az", "gesture_name"]
        for col in required_cols:
            if col not in df.columns:
                return jsonify({"success": False, "error": f"Kolom '{col}' tidak ada"}), 400

        df["label"] = df["gesture_name"].map(GESTURE_NAME_TO_LABEL)
        unmapped    = df[df["label"].isna()]["gesture_name"].unique().tolist()

        if unmapped:
            return jsonify({"success": False, "error": f"Gesture tidak dikenal: {unmapped}"}), 400

        df["label"]  = df["label"].astype(int)
        total_before = len(df)

        label_counts = df["label"].value_counts().to_dict()
        insufficient = [GESTURE_LABELS[int(k)] for k, v in label_counts.items() if v < 5]

        if insufficient:
            return jsonify({"success": False, "error": f"Sampel kurang (min 5): {insufficient}"}), 400

        df        = normalize_dataframe(df)
        df_unique = df.drop_duplicates(subset=["f1", "f2", "ax", "ay", "az"]).reset_index(drop=True)
        total_unique = len(df_unique)

        X = df_unique[FEATURE_COLUMNS].values
        y = df_unique["label"].values

        if total_unique < 10:
            X_train, X_test, y_train, y_test = X, X, y, y
        else:
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=0.2, random_state=42, stratify=y,
            )

        k_range   = range(1, min(16, len(X_train) + 1))
        best_k    = 3
        best_acc  = 0.0
        k_results = []

        for k in k_range:
            knn_tmp = KNeighborsClassifier(n_neighbors=k, metric="euclidean")
            knn_tmp.fit(X_train, y_train)
            acc = accuracy_score(y_test, knn_tmp.predict(X_test))
            k_results.append({"k": k, "accuracy": round(float(acc), 4)})
            if acc > best_acc:
                best_acc = acc
                best_k   = k

        for r in k_results:
            if r["accuracy"] == best_acc and r["k"] % 2 == 1:
                best_k = r["k"]
                break

        knn_final = KNeighborsClassifier(n_neighbors=best_k, metric="euclidean")
        knn_final.fit(X_train, y_train)

        y_pred   = knn_final.predict(X_test)
        accuracy = accuracy_score(y_test, y_pred)
        cm       = confusion_matrix(y_test, y_pred).tolist()
        report   = classification_report(
            y_test, y_pred,
            target_names=[GESTURE_LABELS[i] for i in sorted(GESTURE_LABELS.keys())],
            output_dict=True,
        )

        joblib.dump(knn_final,    MODEL_PATH)
        joblib.dump(CALIB_PARAMS, PARAMS_PATH)

        model  = knn_final
        params = CALIB_PARAMS

        gesture_distribution = {}
        for label_int, gesture_name in GESTURE_LABELS.items():
            count = int((df["label"] == label_int).sum())
            gesture_distribution[gesture_name] = count

        return jsonify({
            "success":               True,
            "message":               "Model KNN berhasil dilatih",
            "k_value":               best_k,
            "accuracy":              round(float(accuracy), 4),
            "accuracy_percent":      round(float(accuracy) * 100, 2),
            "total_samples":         total_before,
            "unique_samples":        total_unique,
            "train_samples":         len(X_train),
            "test_samples":          len(X_test),
            "gesture_distribution":  gesture_distribution,
            "confusion_matrix":      cm,
            "classification_report": report,
            "k_search_results":      k_results,
        })

    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

# =====================================================
# LIVE DATA
# =====================================================

@app.route("/live")
def live():
    return jsonify({"status": "online", "data": latest_data})

# =====================================================
# RESET
# =====================================================

@app.route("/reset", methods=["POST"])
def reset():
    global latest_data
    latest_data = {
        "f1": 0, "f2": 0,
        "ax": 0, "ay": 0, "az": 0,
        "gesture": "-", "prediction": -1,
    }
    return jsonify({"success": True, "message": "Data reset success"})

# =====================================================
# MODEL STATUS
# =====================================================

@app.route("/model-status")
def model_status():
    return jsonify({
        "model_loaded": model is not None,
        "model_path":   MODEL_PATH,
        "k_value":      CHOSEN_K,
        "gestures":     GESTURE_LABELS,
        "calib_params": CALIB_PARAMS,
    })

# =====================================================
# RUN
# =====================================================

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)