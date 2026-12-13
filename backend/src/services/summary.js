const CACHE_TTL_MS = 5 * 60 * 1000; // 5 menit
let cache = { signature: '', teks: '', expiresAt: 0 };

export function buatRingkasanTemplat(ringkasan, obatKritis) {
  const { total_obat, aman, menipis, habis, kedaluwarsa = 0 } = ringkasan;
  if (total_obat === 0) {
    return 'Belum ada data obat yang terdaftar di sistem.';
  }
  if (habis === 0 && menipis === 0 && kedaluwarsa === 0) {
    return `Seluruh ${total_obat} jenis obat saat ini berada dalam kondisi aman di atas batas minimum.`;
  }

  const daftarKedaluwarsa = obatKritis
    .filter((o) => o.status === 'kedaluwarsa')
    .slice(0, 5)
    .map((o) => o.nama);
  const daftarHabis = obatKritis
    .filter((o) => o.status === 'habis')
    .slice(0, 5)
    .map((o) => o.nama);
  const daftarMenipis = obatKritis
    .filter((o) => o.status === 'menipis')
    .slice(0, 5)
    .map((o) => `${o.nama} (sisa ${o.stok_saat_ini} ${o.satuan || 'unit'})`);

  const bagian = [
    `Dari ${total_obat} jenis obat terdaftar, sebanyak ${aman} aman, ${menipis} menipis, ${habis} habis${kedaluwarsa ? `, dan ${kedaluwarsa} kedaluwarsa` : ''}.`,
  ];
  if (daftarKedaluwarsa.length) {
    bagian.push(`Obat kedaluwarsa yang perlu segera ditarik dari rak: ${daftarKedaluwarsa.join(', ')}.`);
  }
  if (daftarHabis.length) {
    bagian.push(`Obat yang habis dan perlu segera dipesan ulang: ${daftarHabis.join(', ')}.`);
  }
  if (daftarMenipis.length) {
    bagian.push(`Obat dengan stok menipis: ${daftarMenipis.join(', ')}.`);
  }
  return bagian.join(' ');
}

export async function buatRingkasanStok(ringkasan, obat) {
  const obatKritis = obat.filter(
    (o) => o.status === 'kedaluwarsa' || o.status === 'habis' || o.status === 'menipis',
  );
  const templat = buatRingkasanTemplat(ringkasan, obatKritis);

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      teks: templat,
      sumber: 'templat',
      catatan: 'Menampilkan ringkasan templat otomatis (API AI belum dikonfigurasi).',
    };
  }

  // Signature berubah otomatis setiap kali angka stok atau daftar obat kritis berubah
  const signature = JSON.stringify({
    ringkasan,
    kritis: obatKritis.map((o) => [o.id, o.stok_saat_ini, o.status]),
  });

  if (cache.signature === signature && Date.now() < cache.expiresAt) {
    return {
      teks: cache.teks,
      sumber: 'ai',
      catatan: 'Ringkasan disusun oleh Gemini AI berdasarkan data stok aktual di database.',
    };
  }

  const daftarKritisTeks = obatKritis.length
    ? obatKritis
        .slice(0, 10)
        .map((o) => `- ${o.nama}: sisa ${o.stok_saat_ini} ${o.satuan || 'unit'} (min ${o.stok_minimum}, status ${o.status})`)
        .join('\n')
    : '- Tidak ada obat menipis atau habis.';

  const prompt = [
    'Kamu adalah asisten pencatatan stok untuk Apotek Puja.',
    'Susun ringkasan kondisi stok dalam 2-3 kalimat bahasa Indonesia yang singkat, jelas, dan mudah dipahami pegawai apotek.',
    'ATURAN KETAT: Gunakan HANYA angka dan nama obat di bawah ini. Jangan mengarang angka, harga, atau obat lain. Tanpa markdown/bullet.',
    '',
    `Data stok aktual: total=${ringkasan.total_obat}, aman=${ringkasan.aman}, menipis=${ringkasan.menipis}, habis=${ringkasan.habis}, kedaluwarsa=${ringkasan.kedaluwarsa || 0}.`,
    'Daftar obat perlu perhatian:',
    daftarKritisTeks,
  ].join('\n');

  try {
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 256,
        },
      }),
      signal: AbortSignal.timeout(4000),
    });

    if (!response.ok) {
      throw new Error(`Gemini HTTP ${response.status}`);
    }

    const payload = await response.json();
      const candidate = payload?.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      const teks = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text)
      .join('')
      .trim();

    if (!teks) {
      throw new Error('Respons Gemini kosong');
    }

    cache = { signature, teks, expiresAt: Date.now() + CACHE_TTL_MS };
    return {
      teks,
      sumber: 'ai',
      catatan: 'Ringkasan disusun oleh Gemini AI berdasarkan data stok aktual di database.',
    };
  } catch (err) {
    console.warn('Gemini summary fallback ke templat:', err.message);
    return {
      teks: templat,
      sumber: 'templat',
      catatan: 'Layanan AI sedang tidak tersedia, menampilkan ringkasan cadangan berbasis templat dari data aktual.',
    };
  }
}