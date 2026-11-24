import { Router } from 'express';
import { query } from '../db.js';
import { ah } from '../middleware/auth.js';

const router = Router();

// GET /api/dashboard -> ringkasan, daftar obat, grafik pemakaian, dan obat mendekati expired
router.get('/', ah(async (_req, res) => {
  const [{ rows: obat }, { rows: harian }, { rows: kategori }] = await Promise.all([
    query('select * from stok_obat order by nama_obat'),
    query(
      `select tanggal_transaksi as tanggal,
              coalesce(sum(jumlah) filter (where jenis_transaksi = 'masuk'), 0)::int as masuk,
              coalesce(sum(jumlah) filter (where jenis_transaksi = 'keluar'), 0)::int as keluar
         from transaksi_stok
        where tanggal_transaksi >= current_date - 29
        group by 1 order by 1`
    ),
    query(`select kategori, count(*)::int as jumlah from obat group by 1 order by 2 desc`),
  ]);

  const ringkasan = {
    total_obat: obat.length,
    aman: obat.filter((o) => o.status_stok === 'aman').length,
    menipis: obat.filter((o) => o.status_stok === 'menipis').length,
    habis: obat.filter((o) => o.status_stok === 'habis').length,
  };
  const batas = new Date(Date.now() + 7 * 3600 * 1000 + 90 * 86400000).toISOString().slice(0, 10);
  const mendekatiExpired = obat
    .filter((o) => o.tanggal_expired && o.tanggal_expired <= batas && o.stok_tersedia > 0)
    .sort((a, b) => a.tanggal_expired.localeCompare(b.tanggal_expired))
    .slice(0, 10);

  res.json({ ringkasan, obat, pemakaian_harian: harian, per_kategori: kategori, mendekati_expired: mendekatiExpired });
}));

export default router;
