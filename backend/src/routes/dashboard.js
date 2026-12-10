import { Router } from 'express';
import { db } from '../supabase.js';
import { requireAuth } from '../middleware/auth.js';
import { buatRingkasanStok } from '../services/summary.js';
import { ambilPrediksiStok } from '../services/prediction.js';

const router = Router();

// GET /api/dashboard -> ringkasan + prediksi + daftar obat beserta status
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

  const [analisis, prediksiStok] = await Promise.all([
    buatRingkasanStok(ringkasan, data),
    ambilPrediksiStok(data),
  ]);

  const obatDenganPrediksi = data.map((item) => ({
    ...item,
    prediksi: prediksiStok.hasil[item.id] || null,
  }));

  res.json({
    ringkasan,
    analisis,
    prediksi_meta: {
      tersedia: prediksiStok.tersedia,
      status: prediksiStok.status,
      pesan: prediksiStok.pesan,
    },
    obat: obatDenganPrediksi,
  });
});

export default router;
