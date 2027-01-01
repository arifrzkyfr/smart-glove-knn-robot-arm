# Smart Glove KNN: Kendali Robot Arm KUKA Berbasis Gestur Tangan

Sarung tangan pintar (ESP32, 2 flex sensor, MPU6050) yang mengenali 5 gestur tangan
dengan algoritma K-Nearest Neighbors (KNN), lalu menerjemahkannya menjadi perintah
pick-and-place untuk robot arm KUKA KR 10 R900 sixx yang disimulasikan di RoboDK.

Proyek skripsi Teknik Informatika, Universitas Komputer Indonesia (2026).
Penulis: Arif Rizky Furqony.

> Tag `v1.0-skripsi` menandai kondisi kode dan data yang sesuai dengan naskah skripsi
> (K = 5, dataset 297 sampel mentah). Perubahan setelah tag itu tidak tercakup di skripsi.

## Arsitektur

~~~text
ESP32 + sensor --HTTP POST--> Laravel API (:8000, MySQL) --> Flask KNN (:5000)
                                      |                              |
                               Dashboard React             label gestur (0-4)
                                      |
                                      +--> RoboDK service (:5050) --> robot KUKA (RoboDK)
~~~

| Lapisan | Komponen |
|---|---|
| Sensing | ESP32, flex sensor F1 (ibu jari, GPIO34) dan F2 (telunjuk, GPIO35), MPU6050 (I2C, SDA 21 / SCL 22) |
| Komunikasi | Laravel REST API, MySQL, dashboard React (Vite) |
| Pemrosesan | Flask + scikit-learn (KNN, Min-Max normalization, moving average N=5) |
| Eksekusi | Python `robolink` (RoboDK) dengan state machine pick-and-place |

## Struktur repo

| Folder | Isi |
|---|---|
| `firmware/smartglove/` | Sketch Arduino untuk ESP32 |
| `web/` | Laravel (REST API) dan dashboard React, lihat [web/README.md](web/README.md) |
| `flask-knn/` | Layanan klasifikasi KNN (`receiver.py`) |
| `robodk-service/` | Layanan kendali robot, state machine, dan scene `SkripsiArif.rdk` |
| `notebooks/` | Notebook Colab pengujian nilai K (5-fold cross-validation) |
| `dataset/` | Dataset sensor 5 gestur (297 sampel mentah) |

## Gestur dan perintah robot

| Label | Gestur | Aksi robot |
|---|---|---|
| 0 | Open Hand | Kembali ke Home (boleh dari state mana pun) |
| 1 | Close Hand | Pick (mengambil objek) |
| 4 | Tilt Right | Mendekati titik tujuan (P3) |
| 2 | Half Close | Place (meletakkan objek) |
| 3 | Tilt Left | Restore (mengembalikan objek) |

Urutan wajib: `IDLE -> (1) PICKED -> (4) APPROACHED -> (2) PLACED -> (3) IDLE`.
Gestur yang datang di luar urutan ditolak dengan HTTP 409. Prediksi baru dikirim ke robot
setelah 3 prediksi berturut-turut sama (stability window).

## Hasil (sesuai naskah skripsi)

- Dataset: 297 sampel mentah, 66 dihapus (F1 atau F2 bernilai 0 dan duplikat), 231 valid.
- Pemilihan K lewat 5-fold stratified cross-validation: K = 5 memberi akurasi 100%
  (simpangan baku 0). K = 1 sampai 4 memberi 97,78%, dan akurasi turun untuk K besar.
- Pengujian real-time dengan sarung tangan: 95,2% dari 186 prediksi. Half Close 73,5%
  (86,7% pada kondisi tunak), empat gestur lain 100%.
- Pick-and-place: 7 dari 7 siklus selesai (rata-rata 1 menit 55 detik), dan 5 dari 5
  percobaan urutan yang salah ditolak.

## Keterbatasan

- Dataset kecil dan dikumpulkan dari satu pengguna. Akurasi 100% pada cross-validation
  tidak berarti sistem bebas salah, dan angkanya tidak setara dengan akurasi real-time
  karena diukur dengan metode yang berbeda.
- Half Close dan Close Hand masih rawan tertukar. Kalibrasi AZ belum disesuaikan sehingga
  nilai AZ ternormalisasi ter-clamp di 1,0 untuk tiga gestur, dan rentang F1 kedua
  gestur itu saling tumpang tindih.
- Robot dikendalikan di simulasi RoboDK, bukan robot fisik.
- Pengujian nilai K pada data yang direkam ulang setelah sidang memberi K optimal
  yang berbeda. Data itu tidak disertakan di repo ini dan tidak dipakai di skripsi.

## Dataset

`dataset/dataset_smartglove_297.csv` (dan `.xlsx` yang sama untuk notebook Colab).

| Kolom | Arti |
|---|---|
| `Gesture` | `open_hand`, `close_hand`, `half_close`, `tilt_left`, `tilt_right` |
| `F1 (ADC)`, `F2 (ADC)` | Pembacaan flex sensor mentah (ibu jari, telunjuk) |
| `AX`, `AY`, `AZ` | Pembacaan akselerometer MPU6050 mentah |
| `* Norm` | Nilai hasil Min-Max normalization (kalibrasi F1 310-855, F2 505-965, AX/AY/AZ +/-16384) |

Sebaran mentah: Open Hand 54, Close Hand 71, Half Close 50, Tilt Left 70, Tilt Right 52.
Kolom `Profile` berisi `-` (data tidak diberi nama pengguna).

## Menjalankan

Prasyarat: Python 3.13, PHP dan Composer, Node.js, MySQL, RoboDK (aplikasi berlisensi,
dibutuhkan untuk bagian robot), Arduino IDE dengan board ESP32.

1. **Firmware.** Di `firmware/smartglove/`, salin `secrets.example.h` menjadi `secrets.h`
   dan isi SSID, password WiFi, dan alamat server (IP laptop, port 8000). Unggah ke ESP32.
2. **Flask KNN.**

   ~~~bash
   cd flask-knn
   pip install -r requirements.txt
   python receiver.py          # port 5000
   ~~~

3. **Laravel dan dashboard.** Lihat [web/README.md](web/README.md).
4. **RoboDK.** Buka `robodk-service/SkripsiArif.rdk` di aplikasi RoboDK, lalu:

   ~~~bash
   cd robodk-service
   pip install -r requirements.txt
   python robodk_service.py    # port 5050
   ~~~

5. Buka dashboard, rekam dataset gestur (halaman Gestur), tekan **Train Model**, lalu
   buka halaman Monitoring.

Model tidak disertakan. Data latih disimpan di MySQL dan direkam lewat dashboard,
jadi model harus dilatih dulu sebelum klasifikasi real-time berjalan.
Repo ini belum menyediakan impor dataset CSV ke database; file di `dataset/` dipakai
sebagai referensi dan untuk notebook.

## Notebook

`notebooks/pengujian_nilai_k_knn.ipynb` dijalankan di Google Colab. Saat diminta mengunggah
file, pilih `dataset/Dataset_SmartGlove_2026-07-14.xlsx`.

## Lisensi

Kode sumber, dataset, dan notebook karya penulis dilisensikan di bawah [MIT License](LICENSE).

Pengecualian: scene `robodk-service/SkripsiArif.rdk` kemungkinan memuat model robot dan
gripper dari pustaka RoboDK (KUKA, Robotiq). Hak cipta model itu tetap milik pemiliknya
masing-masing dan tidak tercakup lisensi MIT. RoboDK adalah perangkat lunak berlisensi
tersendiri.
