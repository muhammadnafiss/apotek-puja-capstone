import { db } from '../supabase.js';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 menit
const DEFAULT_TIMEOUT_MS = 6000;
const MAX_CONCURRENCY = 5;

let cache = { signature: '', value: null, expiresAt: 0 };

function getConfig() {
  const rawUrl = process.env.PREDICTION_API_URL?.trim() || '';
  const baseUrl = rawUrl.replace(/\/+$/, '');
  const apiKey = process.env.PREDICTION_API_KEY?.trim() || '';
  const parsedTimeout = Number(process.env.PREDICTION_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(parsedTimeout) && parsedTimeout >= 1000
      ? parsedTimeout
      : DEFAULT_TIMEOUT_MS;

  return { baseUrl, apiKey, timeoutMs };
}

function buildHeaders(apiKey) {
  return {
    'Content-Type': 'application/json',
    ...(apiKey ? { 'X-API-Key': apiKey } : {}),
  };
}

function groupOutgoingHistory(rows) {
  const byObat = new Map();

  for (const row of rows || []) {
    const obatId = row.obat_id;
    const tanggal = row.tanggal_transaksi;
    const jumlah = Number(row.jumlah) || 0;
    if (!obatId || !tanggal || jumlah <= 0) continue;

    if (!byObat.has(obatId)) {
      byObat.set(obatId, new Map());
    }
    const perTanggal = byObat.get(obatId);
    perTanggal.set(tanggal, (perTanggal.get(tanggal) || 0) + jumlah);
  }

  const result = new Map();
  for (const [obatId, perTanggal] of byObat.entries()) {
    const list = [...perTanggal.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([tanggal, jumlah_keluar]) => ({ tanggal, jumlah_keluar }));
    result.set(obatId, list);
  }
  return result;
}

async function checkHealth(baseUrl, timeoutMs) {
  const res = await fetch(`${baseUrl}/health`, {
    method: 'GET',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`Health check HTTP ${res.status}`);
  }
}

async function predictSingleMedicine(baseUrl, apiKey, timeoutMs, obat, riwayat) {
  const res = await fetch(`${baseUrl}/predict`, {
    method: 'POST',
    headers: buildHeaders(apiKey),
    body: JSON.stringify({
      nama_obat: obat.nama,
      stok_saat_ini: Math.max(0, Number(obat.stok_saat_ini) || 0),
      riwayat_pemakaian: riwayat,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (res.status === 404) {
    return {
      ok: true,
      data: {
        perkiraan_sisa_hari: null,
        model: null,
        status: 'tidak_dimodelkan',
        sudah_dievaluasi: false,
      },
    };
  }

  if (!res.ok) {
    throw new Error(`Predict HTTP ${res.status}`);
  }

  const payload = await res.json();
  return {
    ok: true,
    data: {
      perkiraan_sisa_hari:
        typeof payload.perkiraan_sisa_hari === 'number'
          ? payload.perkiraan_sisa_hari
          : null,
      model: payload.model || null,
      status: payload.status || 'ok',
      sudah_dievaluasi: Boolean(payload.sudah_dievaluasi),
    },
  };
}

export async function ambilPrediksiStok(obatList) {
  const { baseUrl, apiKey, timeoutMs } = getConfig();

  if (!baseUrl) {
    return {
      tersedia: false,
      status: 'belum_dikonfigurasi',
      pesan:
        'Prediksi stok habis tidak tersedia (URL API prediksi belum dikonfigurasi). Data stok aktual tetap ditampilkan.',
      hasil: {},
    };
  }

  if (!Array.isArray(obatList) || obatList.length === 0) {
    return {
      tersedia: true,
      status: 'ok',
      pesan: null,
      hasil: {},
    };
  }

  const { data: transaksiRows, error: txError } = await db
    .from('transaksi_stok')
    .select('obat_id, tanggal_transaksi, jumlah')
    .eq('jenis', 'keluar')
    .order('tanggal_transaksi', { ascending: true });

  if (txError) {
    console.warn('Gagal mengambil riwayat keluar untuk prediksi:', txError.message);
    return {
      tersedia: false,
      status: 'gagal',
      pesan:
        'Prediksi stok habis tidak tersedia karena riwayat pemakaian gagal dimuat. Data stok aktual tetap ditampilkan.',
      hasil: {},
    };
  }

  const riwayatByObat = groupOutgoingHistory(transaksiRows);
  const signature = JSON.stringify({
    baseUrl,
    obat: obatList.map((o) => [o.id, o.nama, o.stok_saat_ini]),
    txCount: transaksiRows?.length || 0,
    lastTx: transaksiRows?.length
      ? transaksiRows[transaksiRows.length - 1].tanggal_transaksi
      : null,
  });

  if (cache.signature === signature && cache.value && Date.now() < cache.expiresAt) {
    return cache.value;
  }

  // Pastikan layanan prediksi hidup sebelum memanggil batch /predict
  try {
    await checkHealth(baseUrl, timeoutMs);
  } catch (err) {
    console.warn('Layanan prediksi tidak dapat dijangkau:', err.message);
    return {
      tersedia: false,
      status: 'gagal',
      pesan:
        'Prediksi stok habis sedang tidak tersedia (layanan prediksi tidak merespons). Data stok aktual tetap ditampilkan.',
      hasil: {},
    };
  }

  const hasil = {};
  const candidates = [];

  for (const obat of obatList) {
    if (obat.status === 'kedaluwarsa') {
      hasil[obat.id] = {
        perkiraan_sisa_hari: null,
        model: null,
        status: 'kedaluwarsa',
        sudah_dievaluasi: false,
      };
      continue;
    }
    const riwayat = riwayatByObat.get(obat.id) || [];
    if (riwayat.length === 0) {
      hasil[obat.id] = {
        perkiraan_sisa_hari: null,
        model: null,
        status: 'data_tidak_cukup',
        sudah_dievaluasi: false,
      };
    } else {
      candidates.push({ obat, riwayat });
    }
  }

  let succeededCount = 0;
  let failedCount = 0;

  for (let i = 0; i < candidates.length; i += MAX_CONCURRENCY) {
    const batch = candidates.slice(i, i + MAX_CONCURRENCY);
    const settled = await Promise.allSettled(
      batch.map(({ obat, riwayat }) =>
        predictSingleMedicine(baseUrl, apiKey, timeoutMs, obat, riwayat)
      )
    );

    settled.forEach((entry, idx) => {
      const { obat } = batch[idx];
      if (entry.status === 'fulfilled' && entry.value?.ok) {
        hasil[obat.id] = entry.value.data;
        succeededCount += 1;
      } else {
        failedCount += 1;
        const reason =
          entry.status === 'rejected' ? entry.reason?.message : 'Unknown error';
        console.warn(`Prediksi gagal untuk ${obat.nama}:`, reason);
      }
    });
  }

  if (candidates.length > 0 && succeededCount === 0 && failedCount > 0) {
    return {
      tersedia: false,
      status: 'gagal',
      pesan:
        'Prediksi stok habis sedang tidak tersedia karena layanan prediksi mengalami gangguan. Data stok aktual tetap ditampilkan.',
      hasil: {},
    };
  }

  const output = {
    tersedia: true,
    status: failedCount > 0 ? 'parsial' : 'ok',
    pesan:
      failedCount > 0
        ? 'Sebagian prediksi obat tidak dapat dimuat. Data stok aktual tetap ditampilkan.'
        : null,
    hasil,
  };

  cache = { signature, value: output, expiresAt: Date.now() + CACHE_TTL_MS };
  return output;
}
