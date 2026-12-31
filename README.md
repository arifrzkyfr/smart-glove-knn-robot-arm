# Smart Glove KNN: Kendali Robot Arm KUKA Berbasis Gestur Tangan

Sarung tangan pintar (ESP32 + 2 flex sensor + MPU6050) yang mengklasifikasikan
5 gestur tangan dengan K-Nearest Neighbors untuk mengendalikan robot arm KUKA KR 10
di RoboDK. Proyek skripsi Teknik Informatika, Universitas Komputer Indonesia (2026).

## Arsitektur
Sensing (ESP32) -> Laravel API + MySQL -> Flask KNN (:5000) -> RoboDK service (:5050)
Dashboard monitoring: React (Vite).

## Struktur repo
| Folder | Isi |
|---|---|
| firmware/ | Sketch ESP32 (Arduino) |
| web/ | Laravel REST API + dashboard React |
| flask-knn/ | Layanan klasifikasi KNN (scikit-learn) |
| robodk-service/ | Layanan kendali robot + state machine, scene .rdk |
| notebooks/ | Eksperimen pemilihan K (cross-validation) |
| dataset/ | Dataset sensor 5 gestur |

## Gestur
0 Open Hand, 1 Close Hand, 2 Half Close, 3 Tilt Left, 4 Tilt Right

## Hasil
- K=5, 5-fold stratified cross-validation: akurasi 100%
- Pengujian real-time: 95,2% (186 prediksi)
- Pick-and-place 7/7 siklus selesai, 5/5 urutan salah ditolak

## Keterbatasan
- Dataset kecil (231 sampel valid) dan satu subjek utama
- Half Close vs Close Hand masih rawan tertukar; kalibrasi AZ ter-clamp
  untuk tiga gestur
- Dua metrik di atas diukur dengan metode berbeda; jangan dibandingkan langsung

## Menjalankan
1. Firmware: salin `secrets.example.h` menjadi `secrets.h`, isi WiFi dan IP laptop
2. Flask: `cd flask-knn && pip install -r requirements.txt && python receiver.py`
3. Laravel: `cd web && cp .env.example .env && composer install && php artisan migrate && php artisan serve --host=0.0.0.0`
4. RoboDK: buka `SkripsiArif.rdk`, lalu `python robodk-service/robodk_service.py`
5. Dashboard: `cd web && npm install && npm run dev`

## Lisensi
(isi setelah diputuskan)
