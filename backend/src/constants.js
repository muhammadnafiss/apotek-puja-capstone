export const KATEGORI = ['Tablet/Kapsul', 'Sirup/Cair', 'Salep/Krim', 'Obat Tetes', 'Alkes/Lainnya'];
export const SATUAN = ['Strip', 'Tablet', 'Botol', 'Box', 'Ampul', 'Vial'];
export const JENIS_TRANSAKSI = ['masuk', 'keluar'];

// Format tanggal ISO YYYY-MM-DD yang valid secara kalender
export function isValidDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function todayISO() {
  // Tanggal hari ini di zona waktu Indonesia (WIB)
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}
