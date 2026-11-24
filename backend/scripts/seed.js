// Seed: membuat akun pegawai + (opsional) mengimpor kartu stok dari Excel.
// Penggunaan:  npm run db:seed                       -> hanya akun pegawai
//              npm run db:seed -- ../data-asli/Data_Obat_Apotek.xlsx   -> + impor data obat
// File Excel asli JANGAN di-commit (sudah di .gitignore).
import bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';
import { pool } from '../src/db.js';

const SATUAN_MAP = {
  tablet: 'Tablet', tab: 'Tablet', kab: 'Tablet', kaplet: 'Tablet', kapsul: 'Tablet',
  btl: 'Botol', botol: 'Botol', strip: 'Strip', box: 'Box', amp: 'Ampul', ampul: 'Ampul', vial: 'Vial',
};
function kategoriDari(satuanAsli, nama) {
  const s = satuanAsli.toLowerCase();
  if (/drop/i.test(nama)) return 'Obat Tetes';
  if (s === 'btl') return 'Sirup/Cair';
  if (s === 'amp' || s === 'vial') return 'Alkes/Lainnya';
  return 'Tablet/Kapsul';
}
const pad = (n) => String(n).padStart(2, '0');
function parseTanggal(v) {
  if (v instanceof Date) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
  if (typeof v === 'number') return parseTanggal(new Date(Math.round((v - 25569) * 86400000)));
  const m = String(v ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : null;
}
const num = (v) => Number(v?.result ?? v) || 0;
const txt = (v) => String(v?.richText ? v.richText.map((r) => r.text).join('') : v ?? '').trim();

async function seedUser() {
  const email = (process.env.SEED_EMAIL || 'pegawai@apotekpuja.local').toLowerCase();
  const password = process.env.SEED_PASSWORD || 'Puja12345';
  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `insert into users (email, password_hash, nama) values ($1,$2,'Pegawai Apotek')
     on conflict (email) do update set password_hash = excluded.password_hash`,
    [email, hash]
  );
  console.log(`Akun pegawai siap: ${email}`);
}

async function importExcel(file) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const ws = wb.worksheets[0];
  const produk = new Map(); // key: nama lowercase

  ws.eachRow((row, i) => {
    if (i === 1) return; // header
    const nama = txt(row.getCell(3).value).replace(/\s+/g, ' ');
    const satuan = txt(row.getCell(4).value);
    const tgl = parseTanggal(row.getCell(2).value);
    if (!nama || !tgl) return;
    const key = nama.toLowerCase();
    if (!produk.has(key)) produk.set(key, { nama, satuan, awal: null, tx: [] });
    const p = produk.get(key);
    const masuk = num(row.getCell(6).value);
    const keluar = num(row.getCell(7).value);
    const ed = parseTanggal(row.getCell(9).value);
    if (p.awal === null) p.awal = num(row.getCell(5).value);
    if (masuk > 0) p.tx.push({ jenis: 'masuk', jumlah: masuk, tgl, ed });
    if (keluar > 0) p.tx.push({ jenis: 'keluar', jumlah: keluar, tgl, ed: null });
  });

  const client = await pool.connect();
  let nObat = 0, nTx = 0;
  try {
    await client.query('begin');
    for (const p of produk.values()) {
      p.tx.sort((a, b) => a.tgl.localeCompare(b.tgl) || (a.jenis === 'masuk' ? -1 : 1));
      const edTerakhir = [...p.tx].reverse().find((t) => t.ed)?.ed || null;
      const satuan = SATUAN_MAP[p.satuan.toLowerCase()] || 'Tablet';
      const r = await client.query(
        `insert into obat (nama_obat, kategori, satuan, stok_awal, stok_minimum, tanggal_expired)
         values ($1,$2,$3,$4,$5,$6) on conflict do nothing returning id`,
        [p.nama, kategoriDari(p.satuan, p.nama), satuan, p.awal || 0, 20, edTerakhir]
      );
      if (!r.rows[0]) continue; // sudah ada -> lewati (seed aman diulang)
      nObat++;
      for (const t of p.tx) {
        await client.query(
          `insert into transaksi_stok (obat_id, jenis_transaksi, jumlah, tanggal_transaksi, tanggal_expired, catatan)
           values ($1,$2,$3,$4,$5,'Impor kartu stok')`,
          [r.rows[0].id, t.jenis, t.jumlah, t.tgl, t.ed]
        );
        nTx++;
      }
    }
    await client.query('commit');
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
  console.log(`Impor selesai: ${nObat} obat baru, ${nTx} transaksi.`);
}

try {
  await seedUser();
  const file = process.argv[2];
  if (file) await importExcel(file);
} catch (e) {
  console.error('Seed gagal:', e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
