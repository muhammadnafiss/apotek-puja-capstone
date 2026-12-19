# Panduan Pengguna — Sistem Stok Obat Apotek Puja

Panduan singkat ini disusun untuk pegawai dan pemilik **Apotek Puja** dalam menggunakan aplikasi pemantauan dan pencatatan stok obat berbasis web (dapat dibuka melalui browser di laptop maupun ponsel).

---

## 1. Masuk ke Aplikasi (Login)

1. Buka tautan aplikasi di browser (Chrome, Edge, Safari, atau Firefox).
2. Pada halaman **Masuk**, isi kolom **Email** dan **Kata Sandi** sesuai akun pegawai atau pemilik yang telah didaftarkan.
   - Klik ikon mata di sebelah kanan kolom kata sandi jika ingin melihat teks kata sandi yang diketik.
3. Klik tombol **Masuk**.
4. Jika berhasil, Anda akan langsung diarahkan ke halaman **Dashboard**.

> **Catatan:** Seluruh halaman operasional tidak dapat dibuka tanpa login. Jika muncul pesan *"Email atau kata sandi salah"*, periksa kembali huruf besar/kecil atau hubungi pemilik/admin apotek.

---

## 2. Memantau Stok di Halaman Dashboard

Halaman **Dashboard** menampilkan gambaran cepat kondisi persediaan saat ini:

- **Kartu Ringkasan (5 Kotak Atas):**
  - **Total Jenis Obat:** Jumlah seluruh obat aktif yang terdaftar.
  - **Stok Aman (Hijau):** Obat layak jual dengan jumlah stok di atas batas minimum.
  - **Stok Menipis (Kuning):** Obat dengan stok mendekati/di bawah batas minimum yang perlu segera diperhatikan.
  - **Stok Habis (Merah):** Obat yang stoknya `0`.
  - **Kedaluwarsa (Merah Tua):** Obat yang telah melewati tanggal kedaluwarsa (klik kartu untuk langsung melihat daftar dan menariknya dari rak).
- **Panel Perlu Perhatian:** Daftar prioritas obat berstatus *Kedaluwarsa*, *Habis*, atau *Menipis*, lengkap dengan tombol cepat **Catat penarikan →** dan **Catat masuk →**.
- **Panel Analisis Persediaan (Ringkasan AI):** Ringkasan otomatis kondisi stok terkini beserta persentase stok, daftar **Prioritas Pengadaan**, dan **Sebaran Kategori Obat**.
  - Jika layanan AI sedang tidak tersedia, sistem tetap menampilkan ringkasan menggunakan **Templat Cadangan** berdasarkan data stok aktual.
- **Visualisasi Stok Terendah (Top 6):** Grafik perbandingan stok saat ini dengan batas minimum untuk 6 obat dengan stok paling rendah.
- **Tabel Inventaris Obat:** Daftar stok lengkap dengan kotak pencarian cepat dan kolom **Perkiraan Habis** (prediksi sisa hari berdasarkan tren pemakaian).
- Klik tombol **Muat ulang** di kanan atas jika ingin menyegarkan data terbaru secara manual.

---

## 3. Mengelola Katalog Obat (Daftar Obat)

Buka menu **Daftar Obat** melalui bilah navigasi (kiri di laptop, atau tab bawah di ponsel).

### Mencari & Menyaring Obat
1. Ketik nama obat, kode, kategori, satuan, atau status pada kotak pencarian.
2. Pilih kategori tertentu pada dropdown **Semua Kategori** (*Tablet/Kapsul/Kaplet, Sirup/Cair, Injeksi, Salep/Krim, Obat Tetes, Alkes/Lainnya*).
3. Klik tombol filter status (**Semua**, **Aman**, **Menipis**, **Habis**, **Kedaluwarsa**, atau **ED ≤ 90 hari**) untuk mempersempit tampilan.
4. Klik tombol **Unduh CSV** di kanan atas tabel jika ingin mengunduh daftar obat sesuai filter aktif ke file `.csv` (dapat dibuka di Excel).

### Mendaftarkan & Mengubah Obat
- **Tambah Obat:** Klik **+ Tambah Obat**, lengkapi data (nama, kategori, satuan, stok awal, stok minimum, dan tanggal kedaluwarsa), lalu klik **Simpan**.
- **Edit Obat:** Klik tombol **Edit** pada baris obat untuk mengubah nama, kategori, satuan, batas stok minimum, atau tanggal kedaluwarsa.
- **Catat Stok / Tarik ED:** Klik tombol **Stok** (atau **Tarik ED** untuk obat kedaluwarsa) agar langsung diarahkan ke halaman pencatatan dengan obat tersebut sudah terpilih.

### Menghapus / Mengarsipkan Obat
1. Klik tombol **Hapus** pada baris obat.
2. **Syarat wajib:** Stok obat harus bernilai **`0`** terlebih dahulu. Jika stok masih ada, catat **Stok Keluar** atau **Penarikan ED** lebih dulu lewat tombol **Ke Perbarui Stok**.
3. Jika stok sudah `0`, klik **Ya, Arsipkan Obat**. Obat akan dipindahkan ke **Arsip Obat** (*soft delete*) sehingga hilang dari daftar aktif, tetapi **riwayat transaksinya tetap aman tersimpan**.

---

## 4. Mengelola Arsip Obat

Buka menu **Arsip Obat** dari bilah navigasi atau tombol **Arsip Obat** di halaman **Daftar Obat**:

- **Pulihkan:** Mengaktifkan kembali obat ke **Daftar Obat** aktif (aktivitas pemulihan otomatis tercatat di Riwayat Transaksi).
- **Pulihkan & Masuk:** Mengaktifkan kembali obat lalu langsung membuka form **Stok Masuk** saat barang baru datang kembali.
- **Hapus Permanen:** Menghapus total data obat beserta seluruh riwayat transaksinya dari database (memerlukan centang konfirmasi karena tidak dapat dibatalkan).

---

## 5. Mencatat Stok Masuk, Keluar, & Obat Kedaluwarsa (Perbarui Stok)

Buka menu **Perbarui Stok** setiap kali ada barang datang, obat terjual/digunakan, atau penarikan obat lewat ED.

1. Pilih **Jenis Transaksi** melalui dropdown di bagian atas formulir:
   - **Stok Masuk:** Mencatat barang yang diterima dari distributor (dapat memperbarui tanggal kedaluwarsa).
   - **Stok Keluar:** Mencatat obat yang digunakan atau terjual.
   - **Obat Kedaluwarsa:** Menarik dan memusnahkan stok obat yang sudah melewati tanggal kedaluwarsa.
2. Cari dan pilih nama/kode obat pada kolom **Pilih Obat**.
3. Masukkan **Jumlah** (bilangan bulat minimal `1`) dan pastikan **Tanggal Transaksi** sesuai.
4. Periksa pratinjau pada panel **Ringkasan Perubahan** di sebelah kanan, tambahkan **Keterangan** bila perlu, lalu klik **Simpan Transaksi**.

> **Penting:** Sistem otomatis menolak transaksi jika jumlah keluar melebihi sisa stok saat ini, jumlah bernilai `0`/negatif, atau tanggal kedaluwarsa lebih awal dari tanggal transaksi. Setelah transaksi disimpan, data Dashboard otomatis diperbarui.

---

## 6. Melihat & Membatalkan Riwayat Transaksi

Buka menu **Riwayat Transaksi** untuk mengaudit seluruh pergerakan stok:

- Cari berdasarkan nama obat atau keterangan, saring berdasarkan **Jenis transaksi** (*Semua jenis*, *Stok masuk*, *Stok keluar*, *Diarsipkan*, *Dipulihkan*) serta rentang tanggal mulai dan akhir.
- Klik **Unduh CSV** untuk mengekspor riwayat transaksi yang tampil ke file `.csv`.
- **Membatalkan Transaksi Salah Input:**
  1. Klik tombol **Batalkan** pada transaksi **Stok Masuk** atau **Stok Keluar** yang ingin dikoreksi.
  2. Isi alasan pembatalan (opsional), lalu klik **Ya, Batalkan Transaksi**.
  3. Demi menjaga jejak audit, baris lama tidak dihapus melainkan otomatis dicatat **transaksi koreksi pembalik** untuk mengembalikan jumlah stok ke kondisi semula.

---

## 7. Keluar dari Aplikasi (Logout)

Jika sudah selesai menggunakan aplikasi (terutama pada perangkat bersama di meja kasir/apotek), klik tombol **Keluar** pada bilah atas agar akun tetap aman.

---

## 8. Kendala Umum & Solusi Cepat

| Kendala | Solusi |
|---|---|
| **Tidak bisa menyimpan stok keluar** | Periksa sisa stok obat tersebut; jumlah keluar tidak boleh melebihi sisa stok yang tersedia. |
| **Obat tidak bisa dihapus/diarsipkan** | Pastikan stok saat ini sudah `0`. Jika masih ada sisa stok, catat **Stok Keluar** atau **Penarikan ED** terlebih dahulu. |
| **Tanggal kedaluwarsa ditolak** | Pastikan tanggal kedaluwarsa (ED) sama dengan atau setelah tanggal transaksi. |
| **Data di dashboard belum berubah** | Data otomatis diperbarui setelah transaksi disimpan; jika diubah dari perangkat lain, klik tombol **Muat ulang** di kanan atas Dashboard. |
| **Ringkasan AI bertuliskan "Templat Cadangan"** | Kondisi ini normal bila layanan AI sedang sibuk/dibatasi; seluruh angka stok tetap akurat dari database. |
| **Halaman terasa lambat saat pertama dibuka** | Tunggu beberapa detik (layanan hosting gratis mungkin sedang aktif kembali setelah lama tidak dibuka), lalu muat ulang halaman. |
