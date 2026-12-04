import { Router } from 'express';
import { db } from '../supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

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

export default router;
