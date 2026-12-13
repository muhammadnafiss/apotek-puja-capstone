import { Router } from 'express';
import { db } from '../supabase.js';
import { enrichMedicineStatus, getTodayWibIso } from '../utils/stockStatus.js';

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
router.get('/', async (req, res) => {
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
  const todayIso = getTodayWibIso();
  res.json(data.map((item) => enrichMedicineStatus(item, todayIso)));
});

// POST /api/obat -> daftarkan obat baru
router.post('/', async (req, res) => {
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

// PUT /api/obat/:id -> perbarui detail obat (nama, kategori, satuan, stok_minimum, tanggal_ed)
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: 'ID obat tidak valid.' });
  }

  const { nama, kategori, satuan, stok_minimum, tanggal_ed } = req.body || {};
  const namaBersih = typeof nama === 'string' ? nama.trim() : '';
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
  if (!Number.isInteger(minimum) || minimum < 0) {
    return res.status(400).json({ message: 'Stok minimum harus bilangan bulat minimal 0.' });
  }
  if (!tanggal_ed || typeof tanggal_ed !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(tanggal_ed)) {
    return res.status(400).json({ message: 'Tanggal kedaluwarsa wajib diisi dengan format valid.' });
  }

  const { data, error } = await db
    .from('obat')
    .update({
      nama: namaBersih,
      kategori,
      satuan,
      stok_minimum: minimum,
      tanggal_ed,
    })
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'Nama obat sudah digunakan oleh obat lain.' });
    }
    console.error('Update obat error:', error);
    return res.status(500).json({ message: 'Gagal memperbarui data obat.' });
  }

  if (!data) {
    return res.status(404).json({ message: 'Obat tidak ditemukan.' });
  }

  const { data: viewRow } = await db
    .from('stok_obat')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  const todayIso = getTodayWibIso();
  const updated = viewRow ? enrichMedicineStatus(viewRow, todayIso) : data;

  res.status(200).json({
    message: `Data obat ${namaBersih} berhasil diperbarui.`,
    obat: updated,
  });
});

export default router;