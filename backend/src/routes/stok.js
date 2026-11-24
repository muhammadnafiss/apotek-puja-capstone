import { Router } from 'express';
import { query } from '../db.js';
import { ah } from '../middleware/auth.js';
import { JENIS_TRANSAKSI, isValidDate, todayISO } from '../constants.js';

const router = Router();

// POST /api/stok  { obat_id, jenis_transaksi, jumlah, tanggal_transaksi, tanggal_expired?, catatan? }
router.post('/', ah(async (req, res) => {
  const b = req.body || {};
  const qty = Number(b.jumlah);
  const obatId = Number(b.obat_id);
  const tgl = b.tanggal_transaksi || todayISO();
  const ed = b.tanggal_expired || null;

  if (!Number.isInteger(obatId) || obatId <= 0) return res.status(400).json({ message: 'Obat wajib dipilih.' });
  if (!JENIS_TRANSAKSI.includes(b.jenis_transaksi)) {
    return res.status(400).json({ message: "Jenis transaksi harus 'masuk' atau 'keluar'." });
  }
  if (!Number.isInteger(qty) || qty <= 0) {
    return res.status(400).json({ message: 'Jumlah harus bilangan bulat lebih dari 0.' });
  }
  if (!isValidDate(tgl)) return res.status(400).json({ message: 'Format tanggal transaksi tidak valid (YYYY-MM-DD).' });
  if (tgl > todayISO()) return res.status(400).json({ message: 'Tanggal transaksi tidak boleh melebihi hari ini.' });
  if (ed && !isValidDate(ed)) return res.status(400).json({ message: 'Format tanggal expired tidak valid (YYYY-MM-DD).' });
  if (b.jenis_transaksi === 'masuk' && !ed) {
    return res.status(400).json({ message: 'Tanggal expired wajib diisi untuk transaksi masuk.' });
  }

  try {
    const { rows } = await query('select catat_transaksi($1,$2,$3,$4,$5,$6,$7) as sisa', [
      obatId, b.jenis_transaksi, qty, tgl, ed, b.catatan ? String(b.catatan).slice(0, 255) : null, req.user.id,
    ]);
    res.status(201).json({ message: 'Stok berhasil diperbarui.', stok_tersedia: rows[0].sisa });
  } catch (e) {
    // Pesan dari fungsi SQL (mis. "Stok tidak cukup") diteruskan apa adanya
    if (e.code === 'P0001') return res.status(400).json({ message: e.message });
    throw e;
  }
}));

// GET /api/stok?obat_id=1&limit=50 -> riwayat transaksi
router.get('/', ah(async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 500);
  const params = [limit];
  let where = '';
  if (req.query.obat_id) { params.push(Number(req.query.obat_id)); where = 'where t.obat_id = $2'; }
  const { rows } = await query(
    `select t.id, o.id_obat, o.nama_obat, o.satuan, t.jenis_transaksi, t.jumlah,
            t.tanggal_transaksi, t.tanggal_expired, t.catatan, t.created_at
       from transaksi_stok t join obat o on o.id = t.obat_id
       ${where}
      order by t.tanggal_transaksi desc, t.id desc limit $1`,
    params
  );
  res.json(rows);
}));

export default router;
