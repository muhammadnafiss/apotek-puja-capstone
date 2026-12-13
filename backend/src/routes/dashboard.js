import { Router } from 'express';
import { db } from '../supabase.js';
import { buatRingkasanStok, buatRingkasanTemplat } from '../services/summary.js';
import { ambilPrediksiStok } from '../services/prediction.js';
import { enrichMedicineStatus, getTodayWibIso } from '../utils/stockStatus.js';

const router = Router();

function buildSummary(enriched) {
  return {
    total_obat: enriched.length,
    aman: enriched.filter((o) => o.status === 'aman').length,
    menipis: enriched.filter((o) => o.status === 'menipis').length,
    habis: enriched.filter((o) => o.status === 'habis').length,
    kedaluwarsa: enriched.filter((o) => o.status === 'kedaluwarsa').length,
    hampir_kedaluwarsa: enriched.filter((o) => o.hampir_kedaluwarsa).length,
  };
}

// GET /api/dashboard -> tambahkan ?fast=1 untuk respons instan tanpa menunggu AI/ML
router.get('/', async (req, res) => {
  const { data, error } = await db.from('stok_obat').select('*').order('nama');
  if (error) {
    console.error('Dashboard error:', error);
    return res.status(500).json({ message: 'Gagal mengambil data dashboard.' });
  }

  const todayIso = getTodayWibIso();
  const enriched = data.map((item) => enrichMedicineStatus(item, todayIso));
  const ringkasan = buildSummary(enriched);

  if (req.query.fast === '1') {
    const obatKritis = enriched.filter(
      (o) => o.status === 'kedaluwarsa' || o.status === 'habis' || o.status === 'menipis',
    );
    return res.json({
      ringkasan,
      analisis: {
        teks: buatRingkasanTemplat(ringkasan, obatKritis),
        sumber: 'templat',
        catatan: 'Menyusun ringkasan AI di latar belakang...',
      },
      prediksi_meta: {
        tersedia: false,
        status: 'memuat',
        pesan: null,
      },
      obat: enriched.map((item) => ({ ...item, prediksi: null })),
    });
  }

  const [analisis, prediksiStok] = await Promise.all([
    buatRingkasanStok(ringkasan, enriched),
    ambilPrediksiStok(enriched),
  ]);

  const obatDenganPrediksi = enriched.map((item) => ({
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

// GET /api/dashboard/insights -> muat Gemini AI + prediksi ML secara paralel di latar belakang
router.get('/insights', async (_req, res) => {
  const { data, error } = await db.from('stok_obat').select('*').order('nama');
  if (error) {
    console.error('Dashboard insights error:', error);
    return res.status(500).json({ message: 'Gagal memuat analisis & prediksi.' });
  }

  const todayIso = getTodayWibIso();
  const enriched = data.map((item) => enrichMedicineStatus(item, todayIso));
  const ringkasan = buildSummary(enriched);

  const [analisis, prediksiStok] = await Promise.all([
    buatRingkasanStok(ringkasan, enriched),
    ambilPrediksiStok(enriched),
  ]);

  res.json({
    analisis,
    prediksi_meta: {
      tersedia: prediksiStok.tersedia,
      status: prediksiStok.status,
      pesan: prediksiStok.pesan,
    },
    prediksi_by_id: prediksiStok.hasil,
  });
});

export default router;
