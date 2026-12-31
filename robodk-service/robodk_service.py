from flask import Flask, request, jsonify
from robodk import robolink, robomath
from robodk.robolink import ITEM_TYPE_ROBOT, ITEM_TYPE_PROGRAM
import threading

app = Flask(__name__)

# =====================================================
# KONEKSI KE ROBODK
# =====================================================
RDK = robolink.Robolink()

robots = RDK.ItemList(ITEM_TYPE_ROBOT)
if not robots:
    raise RuntimeError(
        "Robot tidak ditemukan. Pastikan RoboDK sudah terbuka dan "
        "file SkripsiArif.rdk sedang aktif sebelum menjalankan service ini."
    )
robot = robots[0]
print(f"[ROBODK] Terhubung ke robot: {robot.Name()}")

prog_pick    = RDK.Item("Pick_Part1", ITEM_TYPE_PROGRAM)
prog_place   = RDK.Item("Place_Part2", ITEM_TYPE_PROGRAM)
prog_restore = RDK.Item("Restore", ITEM_TYPE_PROGRAM)
home_target  = RDK.Item("Home_Position")

missing = []
if not prog_pick.Valid():    missing.append("Pick_Part1")
if not prog_place.Valid():   missing.append("Place_Part2")
if not prog_restore.Valid(): missing.append("Restore")
if not home_target.Valid():  missing.append("Home_Position")

if missing:
    raise RuntimeError(f"Item berikut tidak ditemukan di station: {missing}")

# =====================================================
# STATE MACHINE
# IDLE -> (pick) -> PICKED -> (approach) -> APPROACHED -> (place) -> PLACED -> (restore) -> IDLE
# =====================================================
robot_lock          = threading.Lock()
robot_busy          = False
last_executed_label = None
cycle_state         = "IDLE"

# Aturan: label mana yang boleh jalan di state apa
ALLOWED_FROM = {
    1: ["IDLE"],                # Pick
    4: ["PICKED"],              # Approach Part2
    2: ["APPROACHED"],          # Place
    3: ["PLACED", "IDLE"],      # Restore (boleh dipaksa kapan saja untuk reset)
    0: ["IDLE", "PICKED", "APPROACHED", "PLACED"],  # Home selalu boleh
}

NEXT_STATE = {
    1: "PICKED",
    4: "APPROACHED",
    2: "PLACED",
    3: "IDLE",
    0: None,  # Home tidak mengubah cycle_state
}

LABEL_NAMES = {
    0: "Home (Open Hand)",
    1: "Pick (Close Hand)",
    2: "Place (Half Close)",
    3: "Restore (Tilt Left)",
    4: "Approach Part2 (Tilt Right)",
}

def execute_gesture(label):
    global robot_busy, cycle_state
    try:
        if label == 1:
            prog_pick.RunProgram()
        elif label == 4:
            # Approach saja: mendekat ke area Part2 tanpa melepas objek.
            # Menjalankan segmen awal Place_Part2 (MoveJ ke P3) sebagai "ancang-ancang".
            robot.MoveJ(RDK.Item("P3"))
        elif label == 2:
            prog_place.RunProgram()
        elif label == 3:
            prog_restore.RunProgram()
        elif label == 0:
            robot.MoveJ(home_target)

        with robot_lock:
            next_state = NEXT_STATE[label]
            if next_state is not None:
                cycle_state = next_state
            print(f"[STATE] -> {cycle_state}")

    except Exception as e:
        print(f"[EXECUTE ERROR] label={label}: {e}")
    finally:
        with robot_lock:
            robot_busy = False

@app.route("/execute", methods=["POST"])
def execute():
    global robot_busy, last_executed_label

    data  = request.get_json(silent=True) or {}
    label = data.get("prediction")

    if label not in [0, 1, 2, 3, 4]:
        return jsonify({"success": False, "error": "Label tidak valid"}), 400

    with robot_lock:
        if robot_busy:
            return jsonify({
                "success": False,
                "error": "Robot masih bergerak, perintah diabaikan",
            }), 409

        if label == last_executed_label:
            return jsonify({
                "success": True,
                "skipped": True,
                "message": "Gestur sama dengan eksekusi terakhir, dilewati",
            })

        # ── CEK STATE MACHINE ──
        if cycle_state not in ALLOWED_FROM[label]:
            return jsonify({
                "success": False,
                "error": (
                    f"Urutan gestur salah. '{LABEL_NAMES[label]}' tidak bisa "
                    f"dijalankan dari state '{cycle_state}'. "
                    f"State yang diizinkan: {ALLOWED_FROM[label]}"
                ),
                "current_state": cycle_state,
            }), 409

        robot_busy = True
        last_executed_label = label

    threading.Thread(target=execute_gesture, args=(label,), daemon=True).start()

    return jsonify({
        "success": True,
        "message": f"Eksekusi '{LABEL_NAMES[label]}' dimulai",
    })

@app.route("/status")
def status():
    return jsonify({
        "robot_name":   robot.Name(),
        "robot_valid":  robot.Valid(),
        "busy":         robot_busy,
        "last_label":   last_executed_label,
        "cycle_state":  cycle_state,
    })

@app.route("/reset-state", methods=["POST"])
def reset_state():
    global last_executed_label, cycle_state
    last_executed_label = None
    cycle_state = "IDLE"
    return jsonify({"success": True, "cycle_state": cycle_state})

@app.route("/go-home", methods=["POST"])
def go_home():
    """Manual override: paksa balik Home dan reset state, di luar alur gestur."""
    try:
        robot.MoveJ(home_target)
        global cycle_state
        cycle_state = "IDLE"
        return jsonify({"success": True, "cycle_state": cycle_state})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5050, debug=False, threaded=True)