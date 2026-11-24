# Kontrak API — Sistem Stok Obat Apotek Puja (A26-CS168)

Draf untuk disepakati tim (deadline 24–25 Nov). Base URL lokal: `http://localhost:4000/api`.
Semua endpoint selain `/health` dan `/auth/login` wajib header `Authorization: Bearer <token>`.
Error selalu berbentuk `{ "message": "..." }` dengan status 400/401/404/409/500.
Format tanggal: `YYYY-MM-DD`. Nilai `jenis_transaksi` dan `status_stok` huruf kecil.

## Nilai baku (dropdown)
- `kategori`: Tablet/Kapsul, Sirup/Cair, Salep/Krim, Obat Tetes, Alkes/Lainnya
- `satuan`: Strip, Tablet, Botol, Box, **Ampul, Vial** *(usulan tambahan — ada di kartu stok asli; perlu disepakati)*
- `jenis_transaksi`: `masuk` | `keluar`
- `status_stok` (otomatis): `habis` bila stok ≤ 0, `menipis` bila stok ≤ stok_minimum, selain itu `aman`

## Auth
| Method | Path | Body | Respons |
|---|---|---|---|
| POST | `/auth/login` | `{email, password}` | `200 {token, user:{id,email,nama}}` · `400` kosong · `401` salah |
| GET | `/auth/me` | – | `200 {user}` · `401` |

## Obat
Objek obat: `{id, id_obat:"OBT-001", nama_obat, kategori, satuan, stok_awal, stok_minimum, tanggal_expired, stok_tersedia, status_stok}`

| Method | Path | Keterangan |
|---|---|---|
| GET | `/obat?q=&kategori=&status=` | Cari nama/kategori/ID, filter kategori & status → `200 [obat]` |
| GET | `/obat/opsi` | `{kategori:[], satuan:[]}` untuk dropdown |
| GET | `/obat/:id` | `200 obat` · `404` |
| POST | `/obat` | Body `{nama_obat, kategori, satuan, stok_awal, stok_minimum, tanggal_expired}` → `201 obat` · `400` validasi · `409` nama duplikat |
| GET | `/obat/:id/prediksi` | Lihat bagian Prediksi |

## Stok
| Method | Path | Keterangan |
|---|---|---|
| POST | `/stok` | Body `{obat_id, jenis_transaksi, jumlah, tanggal_transaksi, tanggal_expired?, catatan?}` → `201 {message, stok_tersedia}` |
| GET | `/stok?obat_id=&limit=50` | Riwayat transaksi terbaru |

Aturan: `jumlah` bulat > 0; `keluar` ≤ `stok_tersedia`; `tanggal_transaksi` ≤ hari ini; `tanggal_expired` **wajib** untuk `masuk`, opsional untuk `keluar`, dan tidak boleh sebelum tanggal transaksi.

## Dashboard
`GET /dashboard` → `{ringkasan:{total_obat,aman,menipis,habis}, obat:[...], pemakaian_harian:[{tanggal,masuk,keluar}], per_kategori:[{kategori,jumlah}], mendekati_expired:[obat]}`

## Prediksi (integrasi API tim AI Engineer)
Frontend hanya memanggil backend kita; backend memanggil FastAPI (server-to-server).

`GET /obat/:id/prediksi` → backend mengumpulkan pemakaian `keluar` 90 hari terakhir per tanggal, lalu memanggil
`POST {PREDICTION_API_URL}/predict`:
```json
{ "nama_obat": "Paracetamol 500 mg", "stok_saat_ini": 120,
  "riwayat_pemakaian": [{ "tanggal": "2026-11-20", "jumlah_keluar": 10 }] }
```
Pemetaan: `stok_tersedia` (kita) → `stok_saat_ini` (API AI). Respons ke frontend:
- Berhasil: `{tersedia:true, perkiraan_sisa_hari, model, status:"ok"|"contoh"}`
- Gagal/fallback (tanpa error 500): `{tersedia:false, alasan:"..."}` — untuk obat belum dimodelkan (404 dari AI), tanpa riwayat, API mati, atau timeout 5 detik.

### Hal yang perlu disepakati dengan tim AI Engineer
1. Daftar obat yang dimodelkan masih 3 contoh; usul endpoint `GET /models` atau `POST /predict/batch` agar dashboard tidak memanggil satu per satu.
2. Pencocokan `nama_obat` (nama di kartu stok mis. "Polofar plus" vs "Paracetamol 500 mg") — perlu daftar nama baku.
3. Format endpoint ringkasan AI (mis. `POST /summarize`) untuk fitur Gemini.
