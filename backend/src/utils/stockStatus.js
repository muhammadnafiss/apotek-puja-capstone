const NEAR_EXPIRY_DAYS = 90;

export function getTodayWibIso() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function diffDaysIso(targetIso, baseIso) {
  if (!targetIso || typeof targetIso !== 'string') return null;
  const target = new Date(`${targetIso.slice(0, 10)}T00:00:00Z`);
  const base = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(target.getTime()) || Number.isNaN(base.getTime())) return null;
  return Math.round((target.getTime() - base.getTime()) / 86400000);
}

export function enrichMedicineStatus(item, todayIso = getTodayWibIso()) {
  const stok = Number(item.stok_saat_ini) || 0;
  const minimum = Number(item.stok_minimum) || 0;
  const sisaHariEd = diffDaysIso(item.tanggal_ed, todayIso);
  const isExpired = sisaHariEd !== null && sisaHariEd < 0;

  let status;
  if (stok <= 0) {
    status = 'habis';
  } else if (isExpired) {
    status = 'kedaluwarsa';
  } else if (stok <= minimum) {
    status = 'menipis';
  } else {
    status = 'aman';
  }

  const hampirKedaluwarsa =
    stok > 0 && sisaHariEd !== null && sisaHariEd >= 0 && sisaHariEd <= NEAR_EXPIRY_DAYS;

  return {
    ...item,
    status,
    sisa_hari_ed: sisaHariEd,
    hampir_kedaluwarsa: hampirKedaluwarsa,
  };
}
