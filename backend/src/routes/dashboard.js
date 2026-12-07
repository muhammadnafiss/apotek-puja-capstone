import { Router } from 'express';
import { db } from '../supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { buatRingkasanStok } from '../services/summary.js';

const router = Router();

// GET /api/dashboard -> ringkasan + daftar obat beserta status
router.get('/', requireAuth, async (_req, res) => {
  const { data, error } = await db.from('stok_obat').select('*').order('nama');
  if (error) {
  console.error('Dashboard error:', error);
  return res.status(500).json({ message: 'Gagal mengambil data dashboard.' });
}

  const ringkasan = {
    total_obat: data.length,
    aman: data.filter((o) => o.status === 'aman').length,
    menipis: data.filter((o) => o.status === 'menipis').length,
    habis: data.filter((o) => o.status === 'habis').length,
  };
  // Nanti: tambahkan perkiraan hari habis dari API prediksi (FastAPI) + ringkasan AI
  const analisis = await buatRingkasanStok(ringkasan, data);
  res.json({ ringkasan, analisis, obat: data });
});

export default router;
