// Klien untuk API prediksi tim AI Engineer (FastAPI: POST /predict)
// Kontrak: { nama_obat, stok_saat_ini, riwayat_pemakaian: [{tanggal, jumlah_keluar}] }
//       -> { nama_obat, perkiraan_sisa_hari, model, status: 'ok' | 'contoh' }
const BASE = () => process.env.PREDICTION_API_URL || 'http://localhost:8000';

export async function prediksiObat(obat, pool) {
  const { rows } = await pool.query(
    `select tanggal_transaksi as tanggal, sum(jumlah)::int as jumlah_keluar
       from transaksi_stok
      where obat_id = $1 and jenis_transaksi = 'keluar'
        and tanggal_transaksi >= current_date - 90
      group by 1 order by 1`,
    [obat.id]
  );
  if (rows.length === 0) {
    return { tersedia: false, alasan: 'Belum ada riwayat pemakaian 90 hari terakhir.' };
  }
  try {
    const r = await fetch(`${BASE()}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nama_obat: obat.nama_obat,
        stok_saat_ini: obat.stok_tersedia, // stok_tersedia (kita) -> stok_saat_ini (API AI)
        riwayat_pemakaian: rows,
      }),
      signal: AbortSignal.timeout(5000),
    });
    const data = await r.json().catch(() => ({}));
    if (r.status === 404) return { tersedia: false, alasan: 'Obat ini belum tersedia untuk prediksi.' };
    if (!r.ok) return { tersedia: false, alasan: 'Layanan prediksi mengembalikan kesalahan.' };
    return {
      tersedia: true,
      perkiraan_sisa_hari: data.perkiraan_sisa_hari,
      model: data.model,
      status: data.status, // 'contoh' = belum model asli
    };
  } catch {
    // API mati / timeout -> aplikasi tetap berjalan
    return { tersedia: false, alasan: 'Layanan prediksi sedang tidak dapat dihubungi.' };
  }
}
