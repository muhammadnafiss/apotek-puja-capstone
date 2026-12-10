# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Pegawai / Kasir Apotek Puja**: Mencatat stok obat masuk dan keluar harian, mencari ketersediaan obat, dan mendaftarkan obat baru melalui browser laptop/desktop kasir maupun ponsel saat melayani pelanggan.
- **Pemilik Apotek Puja**: Memantau kesehatan persediaan obat, mengidentifikasi stok menipis/habis dan risiko kedaluwarsa (ED), meninjau prediksi kebutuhan pengadaan, serta mengaudit riwayat transaksi pegawai.

## Product Purpose

Memantau persediaan obat Apotek Puja secara real-time, mencegah kekosongan stok (*stock-out*) dan keterlambatan deteksi kedaluwarsa, serta mencatat setiap pergerakan stok masuk dan keluar secara akurat. Keberhasilan berarti pegawai dapat mencatat transaksi dengan cepat tanpa kesalahan pemilihan obat dan pemilik dapat langsung melihat prioritas pengadaan dalam sekali pandang.

## Positioning

Sistem manajemen stok obat ringan yang dirancang khusus untuk operasional harian Apotek Puja dengan menggabungkan pencatatan inventaris, **prediksi perkiraan habis stok berbasis model regresi ML**, dan **ringkasan analisis persediaan berbasis Gemini AI** yang memiliki *graceful fallback* ke templat cadangan berbasis data aktual saat layanan AI/ML sedang tidak tersedia.

## Operating Context

- Aplikasi web berbasis React + Vite + Node.js/Express + Supabase/PostgreSQL, diakses melalui browser desktop (meja kasir bersama) maupun browser ponsel.
- Seluruh halaman operasional (`/`, `/obat`, `/stok`, `/riwayat`) dilindungi autentikasi akun pegawai (`/login`).
- Kategori produk mengikuti taksonomi apotek Indonesia: *Tablet/Kapsul/Kaplet*, *Sirup/Cair*, *Injeksi*, *Salep/Krim*, *Obat Tetes*, dan *Alkes/Lainnya*.
- Dokumentasi operasional tersedia di `docs/PANDUAN_PENGGUNA.md`.

## Capabilities and Constraints

- **Fitur aktif**: Login/logout pegawai, Dashboard ringkasan stok + grafik 6 stok terendah + ringkasan AI + prediksi habis stok, Katalog Daftar Obat dengan pencarian/filter/tambah obat baru, Pencatatan Stok Masuk & Keluar dengan validasi stok dan tanggal ED, serta Riwayat Transaksi dengan pencarian & filter rentang tanggal.
- **Batasan keamanan & privasi**: Repo bersifat privat; dilarang menaruh `.env`, foto kartu stok asli, atau data aktual pasien/apotek di repositori. `SUPABASE_SERVICE_KEY` hanya boleh berada di backend.
- **Ketahanan operasional**: Aplikasi harus tetap akurat dan dapat digunakan penuh meskipun layanan prediksi ML atau Gemini AI sedang tidak tersedia.

## Evidence on Hand

- `README.md` — arsitektur proyek, stack, dan aturan keamanan.
- `docs/PANDUAN_PENGGUNA.md` — panduan lengkap alur operasional pegawai dan pemilik apotek.
- `frontend/src/` — implementasi 5 halaman utama (`loginPage`, `dashboardPage`, `medicinePage`, `stockPage`, `historyPage`).
- Tidak ada testimoni publik, metrik pelanggan eksternal, atau klaim bisnis di luar data aktual database; antarmuka tidak boleh mengarang angka atau bukti fiktif.

## Product Principles

1. **Akurasi dan pencegahan kesalahan di atas dekorasi**: Pencatatan obat keluar/masuk dan status kedaluwarsa berdampak langsung pada operasional apotek; pencegahan salah pilih obat, validasi input, dan feedback status yang tegas adalah prioritas utama.
2. **Cepat dipindai saat jam sibuk**: Pegawai dan pemilik harus bisa menangkap status kritis (Habis, Menipis, Kedaluwarsa/dekat ED) dalam hitungan detik di desktop maupun layar ponsel.
3. **Konteks kerja tidak boleh putus**: Tindak lanjut dari alert Dashboard atau Katalog ke pencatatan stok harus mengalir langsung tanpa memaksa pengguna menghafal nama obat.
4. **Tetap dapat diandalkan tanpa AI**: Prediksi ML dan ringkasan Gemini AI memperkaya keputusan, tetapi seluruh alur inti stok harus tetap jelas dan berfungsi penuh pada mode cadangan.

## Accessibility & Inclusion

- Seluruh antarmuka operasional harus memenuhi keterbacaan standar (kontras teks WCAG AA ≥ 4.5:1, ukuran teks terbaca di desktop & ponsel, indikator fokus keyboard jelas, dan dialog modal dapat ditutup dengan `Escape`).
