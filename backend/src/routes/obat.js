import { Router } from 'express';
import { db } from '../supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const KATEGORI_BAKU = [
  'Tablet/Kapsul/Kaplet',
  'Sirup/Cair',
  'Injeksi',
  'Salep/Krim',
  'Obat Tetes',
  'Alkes/Lainnya',
];

const SATUAN_BAKU = ['Tablet', 'Kaplet', 'Kapsul', 'Botol', 'Vial', 'Ampul', 'Strip', 'Box'];

// GET /api/obat?q=para&kategori=Tablet/Kapsul
router.get('/', requireAuth, async (req, res) => {
  const q = (req.query.q || '').toString().trim().replace(/[%,()]/g, '');
  const kategori = (req.query.kategori || '').toString().trim();

  let query = db.from('stok_obat').select('*').order('nama');

  if (q) {
    query = query.or(`nama.ilike.%${q}%,kategori.ilike.%${q}%,kode_obat.ilike.%${q}%`);
  }

  if (kategori && kategori.toLowerCase() !== 'semua') {
    query = query.eq('kategori', kategori);
  }

  const { data, error } = await query;
  if (error) {
    console.error('Obat error:', error);
    return res.status(500).json({ message: 'Gagal mengambil data obat.' });
  }
  res.json(data);
});

// POST /api/obat -> daftarkan obat baru
router.post('/', requireAuth, async (req, res) => {
  const { nama, kategori, satuan, stok_awal, stok_minimum, tanggal_ed } = req.body || {};

  const namaBersih = typeof nama === 'string' ? nama.trim() : '';
  const awal = Number(stok_awal);
  const minimum = Number(stok_minimum);

  if (!namaBersih) {
    return res.status(400).json({ message: 'Nama obat wajib diisi.' });
  }
  if (!KATEGORI_BAKU.includes(kategori)) {
    return res.status(400).json({ message: 'Kategori obat tidak valid.' });
  }
  if (!SATUAN_BAKU.includes(satuan)) {
    return res.status(400).json({ message: 'Satuan obat tidak valid.' });
  }
  if (!Number.isInteger(awal) || awal < 0) {
    return res.status(400).json({ message: 'Stok awal harus bilangan bulat minimal 0.' });
  }
  if (!Number.isInteger(minimum) || minimum < 0) {
    return res.status(400).json({ message: 'Stok minimum harus bilangan bulat minimal 0.' });
  }
  if (!tanggal_ed) {
    return res.status(400).json({ message: 'Tanggal kedaluwarsa wajib diisi.' });
  }

  const { data, error } = await db
    .from('obat')
    .insert({
      nama: namaBersih,
      kategori,
      satuan,
      stok_awal: awal,
      stok_minimum: minimum,
      tanggal_ed,
    })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'Nama obat sudah terdaftar.' });
    }
    console.error('Tambah obat error:', error);
    return res.status(500).json({ message: 'Gagal menambahkan obat baru.' });
  }

  res.status(201).json({ message: 'Obat berhasil ditambahkan.', obat: data });
});

export default router;