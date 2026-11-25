import { Router } from 'express';
import { db } from '../supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// GET /api/obat?q=para  -> cari berdasarkan nama atau kategori
router.get('/', requireAuth, async (req, res) => {
  const q = (req.query.q || '').toString().trim().replace(/[%,()]/g, '');
  let query = db.from('stok_obat').select('*').order('nama');
  if (q) query = query.or(`nama.ilike.%${q}%,kategori.ilike.%${q}%`);
  const { data, error } = await query;
  if (error) return res.status(500).json({ message: 'Gagal mengambil data obat.' });
  res.json(data);
});

export default router;
