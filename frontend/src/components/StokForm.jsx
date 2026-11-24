import { useState } from 'react';
import { api } from '../api.js';

const hariIni = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

// Formulir barang masuk / keluar untuk satu obat
export default function StokForm({ obat, onClose, onSaved }) {
  const [jenis, setJenis] = useState('keluar');
  const [jumlah, setJumlah] = useState('');
  const [tanggal, setTanggal] = useState(hariIni());
  const [expired, setExpired] = useState('');
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    const qty = Number(jumlah);
    if (!Number.isInteger(qty) || qty <= 0) return setError('Jumlah harus bilangan bulat lebih dari 0.');
    if (jenis === 'keluar' && qty > obat.stok_tersedia) return setError(`Stok tidak cukup (tersisa ${obat.stok_tersedia}).`);
    if (!tanggal || tanggal > hariIni()) return setError('Tanggal transaksi tidak boleh melebihi hari ini.');
    if (jenis === 'masuk' && !expired) return setError('Tanggal expired wajib diisi untuk barang masuk.');
    if (expired && expired < tanggal) return setError('Tanggal expired tidak boleh sebelum tanggal transaksi.');
    setLoading(true);
    try {
      await api('/stok', {
        method: 'POST',
        body: { obat_id: obat.id, jenis_transaksi: jenis, jumlah: qty, tanggal_transaksi: tanggal,
                tanggal_expired: jenis === 'masuk' ? expired : null, catatan: catatan || null },
      });
      onSaved(`Stok ${obat.nama_obat} berhasil diperbarui.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-bg" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit} noValidate>
        <h2>Update Stok</h2>
        <p><b>{obat.nama_obat}</b> ({obat.id_obat}) — stok saat ini {obat.stok_tersedia} {obat.satuan}</p>
        <label>Jenis transaksi</label>
        <select value={jenis} onChange={(e) => setJenis(e.target.value)}>
          <option value="keluar">Keluar</option>
          <option value="masuk">Masuk</option>
        </select>
        <label>Jumlah</label>
        <input type="number" min="1" step="1" value={jumlah} onChange={(e) => setJumlah(e.target.value)} />
        <label>Tanggal transaksi</label>
        <input type="date" max={hariIni()} value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
        {jenis === 'masuk' && (<>
          <label>Tanggal expired</label>
          <input type="date" value={expired} onChange={(e) => setExpired(e.target.value)} />
        </>)}
        <label>Catatan (opsional)</label>
        <input value={catatan} maxLength={255} onChange={(e) => setCatatan(e.target.value)} />
        {error && <p className="err" role="alert">{error}</p>}
        <div className="aksi">
          <button type="button" className="sekunder" onClick={onClose}>Batal</button>
          <button type="submit" disabled={loading}>{loading ? 'Menyimpan...' : 'Simpan'}</button>
        </div>
      </form>
    </div>
  );
}
