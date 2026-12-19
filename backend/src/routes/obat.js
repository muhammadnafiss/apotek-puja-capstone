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

// GET /api/obat/arsip -> daftar obat yang sudah diarsipkan (soft delete)
router.get('/arsip', async (_req, res) => {
  const { data, error } = await db
    .from('obat')
    .select('id, kode_obat, nama, kategori, satuan, stok_minimum, tanggal_ed, deleted_at')
    .eq('is_active', false)
    .order('deleted_at', { ascending: false, nullsFirst: false })
    .order('nama');

  if (error) {
    if (error.code === '42703') {
      return res.status(500).json({
        message: 'Kolom arsip (is_active) belum tersedia di database. Jalankan migrasi SQL terlebih dahulu.',
      });
    }
    console.error('Arsip obat error:', error);
    return res.status(500).json({ message: 'Gagal mengambil daftar arsip obat.' });
  }

  res.json(data || []);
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

// POST /api/obat/:id/pulihkan -> aktifkan kembali obat dari arsip
router.post('/:id/pulihkan', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: 'ID obat tidak valid.' });
  }

  const { data: existing, error: findError } = await db
    .from('obat')
    .select('id, nama, is_active')
    .eq('id', id)
    .maybeSingle();

  if (findError) {
    console.error('Cari arsip obat error:', findError);
    return res.status(500).json({ message: 'Gagal memeriksa data obat.' });
  }
  if (!existing) {
    return res.status(404).json({ message: 'Obat tidak ditemukan.' });
  }
  if (existing.is_active) {
    return res.status(400).json({ message: `Obat ${existing.nama} sudah aktif.` });
  }

  const { error: restoreError } = await db
    .from('obat')
    .update({ is_active: true, deleted_at: null })
    .eq('id', id);

  if (restoreError) {
    if (restoreError.code === '23505') {
      return res.status(409).json({
        message: `Nama obat "${existing.nama}" sudah dipakai oleh obat aktif lain.`,
      });
    }
    console.error('Pulihkan obat error:', restoreError);
    return res.status(500).json({ message: 'Gagal memulihkan obat dari arsip.' });
  }

  const { error: logError } = await db.from('transaksi_stok').insert({
    obat_id: id,
    jenis: 'pulihkan',
    jumlah: 0,
    tanggal_transaksi: getTodayWibIso(),
    catatan: `Obat ${existing.nama} dipulihkan kembali ke katalog aktif`,
    user_id: req.user?.id || null,
  });
  if (logError) {
    console.warn('Gagal mencatat riwayat pemulihan obat:', logError.message);
  }

  res.status(200).json({
    message: `Obat ${existing.nama} berhasil dipulihkan ke daftar aktif.`,
  });
});

// DELETE /api/obat/:id -> Tahap 1: Soft delete (arsip), Tahap 2 (?permanen=true): Hard delete
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: 'ID obat tidak valid.' });
  }

  const permanen = req.query.permanen === 'true';

  const { data: existing, error: findError } = await db
    .from('obat')
    .select('id, nama, satuan, is_active')
    .eq('id', id)
    .maybeSingle();

  if (findError) {
    if (findError.code === '42703') {
      return res.status(500).json({
        message: 'Kolom arsip (is_active) belum tersedia di database. Jalankan migrasi SQL terlebih dahulu.',
      });
    }
    console.error('Cari obat hapus error:', findError);
    return res.status(500).json({ message: 'Gagal memeriksa data obat.' });
  }

  if (!existing) {
    return res.status(404).json({ message: 'Obat tidak ditemukan.' });
  }

  if (!permanen) {
    if (!existing.is_active) {
      return res.status(400).json({ message: `Obat ${existing.nama} sudah berada di arsip.` });
    }

    const { data: stockRow, error: stockError } = await db
      .from('stok_obat')
      .select('stok_saat_ini')
      .eq('id', id)
      .maybeSingle();

    if (stockError) {
      console.error('Cek stok sebelum arsip error:', stockError);
      return res.status(500).json({ message: 'Gagal memeriksa sisa stok obat.' });
    }

    const sisaStok = Number(stockRow?.stok_saat_ini) || 0;
    if (sisaStok > 0) {
      return res.status(400).json({
        message: `Obat ${existing.nama} masih memiliki stok ${sisaStok} ${existing.satuan || 'unit'}. Kosongkan stok terlebih dahulu lewat Stok Keluar atau Penarikan ED.`,
      });
    }

    const { error: archiveError } = await db
      .from('obat')
      .update({ is_active: false, deleted_at: new Date().toISOString() })
      .eq('id', id);

    if (archiveError) {
      console.error('Arsipkan obat error:', archiveError);
      return res.status(500).json({ message: 'Gagal mengarsipkan obat.' });
    }

    const { error: logError } = await db.from('transaksi_stok').insert({
      obat_id: id,
      jenis: 'arsip',
      jumlah: 0,
      tanggal_transaksi: getTodayWibIso(),
      catatan: `Obat ${existing.nama} diarsipkan (dinonaktifkan dari katalog aktif)`,
      user_id: req.user?.id || null,
    });
    if (logError) {
      console.warn('Gagal mencatat riwayat pengarsipan obat:', logError.message);
    }

    return res.status(200).json({
      message: `Obat ${existing.nama} berhasil diarsipkan. Riwayat transaksi tetap tersimpan.`,
    });
  }

  // Tahap 2: Hard delete hanya diizinkan setelah obat diarsipkan (soft delete)
  if (existing.is_active) {
    return res.status(400).json({
      message: `Arsipkan obat ${existing.nama} terlebih dahulu sebelum menghapus permanen dari database.`,
    });
  }

  const { error: deleteError } = await db
    .from('obat')
    .delete()
    .eq('id', id);

  if (deleteError) {
    console.error('Hapus permanen obat error:', deleteError);
    return res.status(500).json({ message: 'Gagal menghapus obat secara permanen.' });
  }

  res.status(200).json({
    message: `Obat ${existing.nama} beserta riwayat transaksinya telah dihapus permanen.`,
  });
});

export default router;