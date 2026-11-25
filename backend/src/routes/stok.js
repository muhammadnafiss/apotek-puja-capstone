import { Router } from 'express';
import { db } from '../supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// POST /api/stok  { obat_id, jenis: 'masuk'|'keluar', jumlah, catatan? }
router.post('/', requireAuth, async (req, res) => {
  const { obat_id, jenis, jumlah, catatan } = req.body || {};
  const qty = Number(jumlah);

  if (!obat_id) return res.status(400).json({ message: 'Obat wajib dipilih.' });
  if (!['masuk', 'keluar'].includes(jenis)) {
    return res.status(400).json({ message: "Jenis harus 'masuk' atau 'keluar'." });
  }
  if (!Number.isInteger(qty) || qty <= 0) {
    return res.status(400).json({ message: 'Jumlah harus bilangan bulat lebih dari 0.' });
  }

  const { data, error } = await db.rpc('catat_transaksi', {
    p_obat_id: obat_id,
    p_jenis: jenis,
    p_jumlah: qty,
    p_catatan: catatan || null,
    p_user_id: req.user.id,
  });

  if (error) {
    // Pesan dari fungsi SQL (mis. "Stok tidak cukup") diteruskan apa adanya
    return res.status(400).json({ message: error.message });
  }
  res.status(201).json({ message: 'Stok berhasil diperbarui.', sisa_stok: data });
});

export default router;
