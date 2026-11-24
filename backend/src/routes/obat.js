import { Router } from 'express';
import { pool, query } from '../db.js';
import { ah } from '../middleware/auth.js';
import { KATEGORI, SATUAN, isValidDate, todayISO } from '../constants.js';
import { prediksiObat } from '../services/prediksi.js';

const router = Router();

// GET /api/obat?q=para&kategori=Sirup/Cair&status=menipis
router.get('/', ah(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const kategori = String(req.query.kategori || '').trim();
  const status = String(req.query.status || '').trim();
  const where = [];
  const params = [];
  if (q) {
    params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
    where.push(`(nama_obat ilike $${params.length} or kategori ilike $${params.length} or id_obat ilike $${params.length})`);
  }
  if (kategori) { params.push(kategori); where.push(`kategori = $${params.length}`); }
  if (status) { params.push(status); where.push(`status_stok = $${params.length}`); }
  const sql = `select * from stok_obat ${where.length ? 'where ' + where.join(' and ') : ''} order by nama_obat`;
  const { rows } = await query(sql, params);
  res.json(rows);
}));

// GET /api/obat/opsi -> daftar dropdown baku
router.get('/opsi', (_req, res) => res.json({ kategori: KATEGORI, satuan: SATUAN }));

// POST /api/obat  { nama_obat, kategori, satuan, stok_awal, stok_minimum, tanggal_expired }
router.post('/', ah(async (req, res) => {
  const b = req.body || {};
  const nama = String(b.nama_obat || '').trim().replace(/\s+/g, ' ');
  const stokAwal = Number(b.stok_awal);
  const stokMin = Number(b.stok_minimum);
  const ed = b.tanggal_expired;

  if (!nama) return res.status(400).json({ message: 'Nama obat wajib diisi.' });
  if (!KATEGORI.includes(b.kategori)) return res.status(400).json({ message: 'Kategori tidak valid.' });
  if (!SATUAN.includes(b.satuan)) return res.status(400).json({ message: 'Satuan tidak valid.' });
  if (!Number.isInteger(stokAwal) || stokAwal < 0) return res.status(400).json({ message: 'Stok awal harus bilangan bulat ≥ 0.' });
  if (!Number.isInteger(stokMin) || stokMin < 0) return res.status(400).json({ message: 'Stok minimum harus bilangan bulat ≥ 0.' });
  if (!isValidDate(ed)) return res.status(400).json({ message: 'Tanggal expired wajib diisi (format YYYY-MM-DD).' });
  if (ed < todayISO()) return res.status(400).json({ message: 'Tanggal expired tidak boleh sudah lewat.' });

  try {
    const ins = await query(
      `insert into obat (nama_obat, kategori, satuan, stok_awal, stok_minimum, tanggal_expired)
       values ($1,$2,$3,$4,$5,$6) returning id`,
      [nama, b.kategori, b.satuan, stokAwal, stokMin, ed]
    );
    const { rows } = await query('select * from stok_obat where id = $1', [ins.rows[0].id]);
    res.status(201).json(rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ message: `Obat "${nama}" sudah terdaftar.` });
    throw e;
  }
}));

// GET /api/obat/:id
router.get('/:id(\\d+)', ah(async (req, res) => {
  const { rows } = await query('select * from stok_obat where id = $1', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ message: 'Obat tidak ditemukan.' });
  res.json(rows[0]);
}));

// GET /api/obat/:id/prediksi -> perkiraan sisa hari dari API tim AI (dengan fallback)
router.get('/:id(\\d+)/prediksi', ah(async (req, res) => {
  const { rows } = await query('select * from stok_obat where id = $1', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ message: 'Obat tidak ditemukan.' });
  res.json(await prediksiObat(rows[0], pool));
}));

export default router;
