# Panduan Pengguna — Sistem Stok Obat Apotek Puja

Panduan singkat ini disusun untuk pegawai dan pemilik **Apotek Puja** dalam menggunakan aplikasi pemantauan dan pencatatan stok obat berbasis web (dapat dibuka melalui browser di laptop maupun ponsel).

---

## 1. Masuk ke Aplikasi (Login)

1. Buka tautan aplikasi di browser (Chrome, Edge, Safari, atau Firefox).
2. Pada halaman **Masuk**, isi kolom **Email** dan **Kata Sandi** sesuai akun pegawai yang telah didaftarkan.
   - Klik ikon mata di sebelah kanan kolom kata sandi jika ingin melihat teks kata sandi yang diketik.
3. Klik tombol **Masuk**.
4. Jika berhasil, Anda akan langsung diarahkan ke halaman **Dashboard**.

> **Catatan:** Halaman stok dan dashboard tidak dapat dibuka tanpa login. Jika muncul pesan *"Email atau kata sandi salah"*, periksa kembali huruf besar/kecil atau hubungi admin apotek.

---

## 2. Memantau Stok di Halaman Dashboard

Halaman **Dashboard** menampilkan gambaran cepat kondisi persediaan saat ini:

- **Kartu Ringkasan (4 Kotak Atas):**
  - **Total Jenis Obat:** Jumlah seluruh obat yang terdaftar.
  - **Stok Aman (Hijau):** Obat dengan jumlah stok di atas batas minimum.
  - **Stok Menipis (Kuning):** Obat dengan stok mendekati/di bawah batas minimum yang perlu segera diperhatikan.
  - **Stok Habis (Merah):** Obat yang stoknya `0`.
- **Panel Perlu Perhatian:** Daftar prioritas obat yang berstatus *Menipis* atau *Habis*.
- **Panel Analisis Persediaan:** Ringkasan otomatis kondisi stok beserta prioritas pengadaan dan sebaran kategori obat.
  - Jika layanan AI sedang tidak tersedia, sistem tetap menampilkan ringkasan menggunakan **Templat Cadangan** berdasarkan data stok aktual.
- **Visualisasi Stok Terendah:** Grafik perbandingan stok saat ini dengan batas minimum untuk 6 obat dengan stok terendah.
- **Tabel Inventaris Obat:** Gunakan kotak pencarian di bagian atas tabel untuk mencari cepat berdasarkan nama obat, kategori, atau status.
- Klik tombol **Muat ulang** di kanan atas jika ingin menyegarkan data terbaru.

---

## 3. Mencari & Menambah Obat (Daftar Obat)

Buka menu **Daftar Obat** melalui bilah navigasi (atas di laptop, atau tab bawah di ponsel).

### Mencari & Menyaring Obat
1. Ketik nama obat pada kotak pencarian (**Cari nama obat, kategori, satuan, atau status...**).
2. Pilih kategori tertentu pada dropdown **Semua Kategori** (*Tablet/Kapsul/Kaplet, Sirup/Cair, Injeksi, Salep/Krim, Obat Tetes, Alkes/Lainnya*).
3. Klik tombol filter status (**Semua**, **Aman**, **Menipis**, atau **Habis**) untuk mempersempit tampilan.

### Mendaftarkan Obat Baru
1. Klik tombol **+ Tambah Obat** di kanan atas.
2. Lengkapi data obat pada formulir (nama obat, kategori, satuan, stok awal, stok minimum, dan tanggal kedaluwarsa jika ada).
3. Klik **Simpan**. Obat baru akan langsung muncul di daftar dan terhitung di dashboard.

---

## 4. Mencatat Stok Masuk & Keluar (Perbarui Stok)

Buka menu **Perbarui Stok** setiap kali ada barang datang atau obat terjual/digunakan.

### A. Mencatat Barang Masuk
1. Pilih tab **Stok Masuk** (ikon panah ke bawah `↓`).
2. Pilih nama obat pada daftar pilihan.
3. Masukkan **Jumlah** barang masuk (harus berupa bilangan bulat positif, minimal `1`).
4. Pastikan **Tanggal Transaksi** sesuai (otomatis terisi tanggal hari ini).
5. Isi **Tanggal Kedaluwarsa (ED)** jika ada (tidak boleh lebih awal dari tanggal transaksi).
6. Tambahkan **Catatan/Keterangan** bila perlu (misalnya nama distributor atau nomor faktur).
7. Klik tombol simpan. Jumlah stok obat akan bertambah otomatis dan muncul notifikasi berhasil.

### B. Mencatat Barang Keluar
1. Pilih tab **Stok Keluar** (ikon panah ke atas `↑`).
2. Pilih nama obat dan masukkan **Jumlah** obat yang keluar.
3. Pastikan **Tanggal Transaksi** benar dan tambahkan catatan bila perlu.
4. Klik tombol simpan. Jumlah stok obat akan berkurang otomatis dan angka di **Dashboard** ikut berubah.

> **Penting:** Sistem otomatis menolak transaksi jika jumlah keluar melebihi sisa stok saat ini, jumlah bernilai `0`/negatif, atau tanggal kedaluwarsa lebih awal dari tanggal transaksi.

---

## 5. Melihat Riwayat Transaksi

Buka menu **Riwayat** untuk memeriksa catatan keluar-masuk obat:

- Ketik nama obat atau keterangan pada kotak pencarian.
- Saring berdasarkan **Jenis transaksi** (*Semua jenis*, *Stok masuk*, atau *Stok keluar*) serta rentang tanggal mulai dan tanggal akhir.
- Transaksi masuk ditandai badge hijau dengan tanda **`+`**, sedangkan transaksi keluar ditandai badge merah/oranye dengan tanda **`-`**.
- Klik **Reset filter** untuk mengembalikan tampilan ke seluruh transaksi.

---

## 6. Keluar dari Aplikasi (Logout)

Jika sudah selesai menggunakan aplikasi (terutama pada perangkat bersama di meja kasir/apotek), klik tombol **Keluar** pada bilah navigasi agar akun tetap aman.

---

## 7. Kendala Umum & Solusi Cepat

| Kendala | Solusi |
|---|---|
| **Tidak bisa menyimpan stok keluar** | Periksa sisa stok obat tersebut; jumlah keluar tidak boleh melebihi sisa stok yang tersedia. |
| **Tanggal kedaluwarsa ditolak** | Pastikan tanggal kedaluwarsa (ED) sama dengan atau setelah tanggal transaksi. |
| **Data di dashboard belum berubah** | Klik tombol **Muat ulang** di kanan atas halaman Dashboard. |
| **Ringkasan AI bertuliskan "Templat Cadangan"** | Kondisi ini normal bila layanan AI sedang sibuk/dibatasi; seluruh angka stok tetap akurat dari database. |
| **Halaman terasa lambat saat pertama dibuka** | Tunggu beberapa detik (layanan hosting gratis mungkin sedang aktif kembali setelah lama tidak dibuka), lalu muat ulang halaman. |
