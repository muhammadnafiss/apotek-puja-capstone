import { Router } from 'express';
import { db } from '../supabase.js';
import { getTodayWibIso } from '../utils/stockStatus.js';

const router = Router();

const USER_EMAIL_CACHE_TTL_MS = 5 * 60 * 1000;
let userEmailCache = { map: {}, expiresAt: 0 };

async function getEmailByUserId(requiredIds = []) {
  const missingFromCache = requiredIds.some((uid) => !userEmailCache.map[uid]);
  if (!missingFromCache && Date.now() < userEmailCache.expiresAt) {
    return userEmailCache.map;
  }
  const map = { ...userEmailCache.map };
  try {
    if (db.auth?.admin?.listUsers) {
      const { data: usersResult } = await db.auth.admin.listUsers({ perPage: 200 });
      for (const u of usersResult?.users || []) {
        if (u?.id && u?.email) map[u.id] = u.email;
      }
      userEmailCache = { map, expiresAt: Date.now() + USER_EMAIL_CACHE_TTL_MS };
    }
  } catch (lookupErr) {
    console.warn('Gagal mengambil email petugas:', lookupErr?.message);
  }
  return map;
}

// GET /api/stok?halaman=1
router.get('/', async (req, res) => {
  const halaman = Number(req.query.halaman ?? 1);
  const ukuranHalaman = 50;
  const awal = (halaman - 1) * ukuranHalaman;
  const akhir = awal + ukuranHalaman - 1;

  if (!Number.isSafeInteger(halaman) || halaman < 1 || !Number.isSafeInteger(akhir)) {
    return res.status(400).json({ message: 'Nomor halaman tidak valid.' });
  }

  const { data, error, count } = await db
    .from('transaksi_stok')
    .select(
      'id, obat_id, jenis, jumlah, tanggal_transaksi, tanggal_expired, catatan, user_id, obat(nama, satuan)',
      { count: 'exact' }
    )
    .order('tanggal_transaksi', { ascending: false })
    .order('id', { ascending: false })
    .range(awal, akhir);

  if (error) {
    console.error('Gagal memuat riwayat stok:', error);
    return res.status(500).json({ message: 'Gagal memuat riwayat transaksi.' });
  }

  const userIds = [...new Set((data || []).map((row) => row.user_id).filter(Boolean))];
  const emailByUserId = userIds.length > 0 ? await getEmailByUserId(userIds) : {};
  if (req.user?.id && req.user?.email) {
    emailByUserId[req.user.id] = req.user.email;
  }

  const rowIds = (data || []).map((row) => row.id);
  const cancelledIds = new Set();
  if (rowIds.length > 0) {
    const { data: reversals } = await db
      .from('transaksi_stok')
      .select('catatan')
      .ilike('catatan', '[BATAL #%');
    for (const r of reversals || []) {
      const match = String(r.catatan || '').match(/^\[BATAL #(\d+)\]/);
      if (match) cancelledIds.add(Number(match[1]));
    }
  }

  const enriched = (data || []).map((row) => {
    const isReversal = /^\[BATAL #\d+\]/.test(String(row.catatan || ''));
    return {
      ...row,
      petugas_email: row.user_id ? emailByUserId[row.user_id] || null : null,
      sudah_dibatalkan: cancelledIds.has(row.id),
      adalah_pembatalan: isReversal,
    };
  });

  return res.json({ transaksi: enriched, halaman, total: count });
});

// POST /api/stok
router.post('/', async (req, res) => {
  const {
    obat_id,
    jenis,
    jumlah,
    tanggal_transaksi,
    tanggal_expired,
    catatan,
  } = req.body || {};

  if (!['string', 'number'].includes(typeof obat_id) || !/^[1-9]\d*$/.test(String(obat_id))) {
    return res.status(400).json({ message: 'Obat wajib dipilih.' });
  }

  if (!['masuk', 'keluar'].includes(jenis)) {
    return res.status(400).json({ message: "Jenis harus 'masuk' atau 'keluar'." });
  }

  const qty = Number(jumlah);
  if (
    !['string', 'number'].includes(typeof jumlah) ||
    !Number.isInteger(qty) ||
    qty < 1 ||
    qty > 2147483647
  ) {
    return res.status(400).json({ message: 'Jumlah harus bilangan bulat positif dalam batas yang didukung.' });
  }

  const formatTanggal = /^\d{4}-\d{2}-\d{2}$/;
  if (typeof tanggal_transaksi !== 'string' || !formatTanggal.test(tanggal_transaksi)) {
    return res.status(400).json({ message: 'Isi tanggal transaksi dengan format YYYY-MM-DD.' });
  }

  const kedaluwarsa = jenis === 'masuk' ? tanggal_expired || null : null;
  if (kedaluwarsa !== null && (
    typeof kedaluwarsa !== 'string' ||
    !formatTanggal.test(kedaluwarsa) ||
    kedaluwarsa < tanggal_transaksi
  )) {
    return res.status(400).json({
      message: 'Tanggal kedaluwarsa harus valid dan tidak boleh sebelum tanggal transaksi.',
    });
  }

  if (catatan != null && typeof catatan !== 'string') {
    return res.status(400).json({ message: 'Keterangan harus berupa teks.' });
  }

  const { data, error } = await db.rpc('catat_transaksi', {
    p_obat_id: obat_id,
    p_jenis: jenis,
    p_jumlah: qty,
    p_catatan: catatan?.trim() || null,
    p_user_id: req.user.id,
    p_tanggal_transaksi: tanggal_transaksi,
    p_tanggal_expired: kedaluwarsa,
  });

  if (error?.code === 'P0001') {
    return res.status(400).json({ message: error.message });
  }

  if (error?.code === '22007' || error?.code === '22008') {
    return res.status(400).json({ message: 'Tanggal yang dimasukkan tidak valid.' });
  }

  if (error) {
    console.error('Gagal mencatat transaksi stok:', error);
    return res.status(500).json({ message: 'Gagal menyimpan transaksi stok.' });
  }

  return res.status(201).json({
    message: 'Stok berhasil diperbarui.',
    sisa_stok: data,
  });
});

// POST /api/stok/:id/batalkan -> buat transaksi koreksi lawan (audit-safe)
router.post('/:id/batalkan', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: 'ID transaksi tidak valid.' });
  }

  const alasan = typeof req.body?.alasan === 'string' ? req.body.alasan.trim() : '';

  const { data: tx, error: findError } = await db
    .from('transaksi_stok')
    .select('id, obat_id, jenis, jumlah, tanggal_transaksi, catatan, obat(nama, satuan, is_active)')
    .eq('id', id)
    .maybeSingle();

  if (findError) {
    console.error('Cari transaksi batalkan error:', findError);
    return res.status(500).json({ message: 'Gagal memeriksa transaksi.' });
  }
  if (!tx) {
    return res.status(404).json({ message: 'Transaksi tidak ditemukan.' });
  }
  if (!['masuk', 'keluar'].includes(tx.jenis)) {
    return res.status(400).json({ message: 'Hanya transaksi Stok Masuk atau Stok Keluar yang dapat dibatalkan.' });
  }
  if (/^\[BATAL #\d+\]/.test(String(tx.catatan || ''))) {
    return res.status(400).json({ message: 'Transaksi koreksi pembatalan tidak dapat dibatalkan ulang.' });
  }
  if (tx.obat && tx.obat.is_active === false) {
    return res.status(400).json({
      message: `Obat ${tx.obat.nama} sedang diarsipkan. Pulihkan obat terlebih dahulu sebelum membatalkan transaksi.`,
    });
  }

  const { data: existingReversal, error: dupError } = await db
    .from('transaksi_stok')
    .select('id')
    .ilike('catatan', `[BATAL #${id}]%`)
    .limit(1);

  if (dupError) {
    console.error('Cek duplikat pembatalan error:', dupError);
    return res.status(500).json({ message: 'Gagal memeriksa status pembatalan transaksi.' });
  }
  if (existingReversal && existingReversal.length > 0) {
    return res.status(400).json({ message: 'Transaksi ini sudah pernah dibatalkan sebelumnya.' });
  }

  const reverseJenis = tx.jenis === 'masuk' ? 'keluar' : 'masuk';
  const jenisLabel = tx.jenis === 'masuk' ? 'Stok Masuk' : 'Stok Keluar';
  const catatanKoreksi = `[BATAL #${id}] Pembatalan ${jenisLabel} (${tx.tanggal_transaksi})${alasan ? ` — ${alasan}` : ''}`;

  const { data: sisaStok, error: rpcError } = await db.rpc('catat_transaksi', {
    p_obat_id: tx.obat_id,
    p_jenis: reverseJenis,
    p_jumlah: tx.jumlah,
    p_catatan: catatanKoreksi,
    p_user_id: req.user.id,
    p_tanggal_transaksi: getTodayWibIso(),
    p_tanggal_expired: null,
  });

  if (rpcError?.code === 'P0001') {
    return res.status(400).json({ message: rpcError.message });
  }
  if (rpcError) {
    console.error('Gagal membatalkan transaksi:', rpcError);
    return res.status(500).json({ message: 'Gagal mencatat transaksi pembatalan.' });
  }

  return res.status(201).json({
    message: `Transaksi ${jenisLabel} ${tx.obat?.nama || ''} (${tx.jumlah} ${tx.obat?.satuan || 'unit'}) berhasil dibatalkan melalui jurnal koreksi.`,
    sisa_stok: sisaStok,
  });
});

export default router;