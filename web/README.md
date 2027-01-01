# Web: API Laravel dan Dashboard React

Backend REST API (Laravel) dan dashboard (React, Vite) untuk sistem Smart Glove KNN.
Gambaran sistem lengkap ada di [README utama](../README.md).

## Fungsi

| Halaman | Fungsi |
|---|---|
| Dashboard | Ringkasan sistem |
| Gestur | Merekam dataset: pilih profil dan gestur, tekan Record (sampel setiap 200 ms), lalu Stop untuk menyimpan ke MySQL |
| Monitoring | Pembacaan sensor real-time (diperbarui setiap 500 ms), hasil klasifikasi KNN, dan status perintah robot |
| Remote Robot | Kendali robot dari dashboard |
| Device Setup | Form konfigurasi perangkat (SSID, password WiFi, URL API) |

## Endpoint utama

| Endpoint | Fungsi |
|---|---|
| `POST /api/sensor/live` | Menerima data sensor dari ESP32, memicu prediksi dan perintah robot |
| `GET /api/live` | Data terbaru yang ditampilkan halaman Monitoring |
| `/api/gestures` | Menyimpan dan membaca dataset gestur |

Daftar lengkap ada di `routes/api.php`.

## Basis data

Tiga tabel: `profiles`, `gesture_profiles` (ringkasan per profil dan gestur), dan
`gesture_samples` (sampel mentah beserta nilai ternormalisasi).

## Instalasi

~~~bash
cd web
composer install
cp .env.example .env
php artisan key:generate
# isi DB_DATABASE, DB_USERNAME, DB_PASSWORD di .env, lalu buat databasenya di MySQL
php artisan migrate
npm install
npm run dev
php artisan serve --host=0.0.0.0 --port=8000
~~~

`--host=0.0.0.0` dibutuhkan agar ESP32 di jaringan yang sama bisa menjangkau server.

## Catatan

- Alamat layanan Flask (`127.0.0.1:5000`) dan RoboDK (`127.0.0.1:5050`) ditulis langsung di
  controller (`SensorController.php`, `AIController.php`), belum dipindah ke `.env`.
  Ketiga layanan diasumsikan berjalan di laptop yang sama.
- Isi `.env` (password database) tidak pernah di-commit. Hanya `.env.example` yang ada di repo.
