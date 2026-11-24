import { useState } from 'react';
import { api } from '../api.js';

export const KATEGORI = ['Tablet/Kapsul', 'Sirup/Cair', 'Salep/Krim', 'Obat Tetes', 'Alkes/Lainnya'];
export const SATUAN = ['Strip', 'Tablet', 'Botol', 'Box', 'Ampul', 'Vial'];
const hariIni = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

// Formulir pendaftaran obat baru
export default function ObatForm({ onClose, onSaved }) {
  const [f, setF] = useState({ nama_obat: '', kategori: KATEGORI[0], satuan: SATUAN[0], stok_awal: '0', stok_minimum: '10', tanggal_expired: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!f.nama_obat.trim()) return setError('Nama obat wajib diisi.');
    const awal = Number(f.stok_awal), min = Number(f.stok_minimum);
    if (!Number.isInteger(awal) || awal < 0) return setError('Stok awal harus bilangan bulat ≥ 0.');
    if (!Number.isInteger(min) || min < 0) return setError('Stok minimum harus bilangan bulat ≥ 0.');
    if (!f.tanggal_expired) return setError('Tanggal expired wajib diisi.');
    if (f.tanggal_expired < hariIni()) return setError('Tanggal expired tidak boleh sudah lewat.');
    setLoading(true);
    try {
      await api('/obat', { method: 'POST', body: { ...f, stok_awal: awal, stok_minimum: min } });
      onSaved(`Obat ${f.nama_obat.trim()} berhasil didaftarkan.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-bg" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit} noValidate>
        <h2>Tambah Obat Baru</h2>
        <label>Nama obat</label>
        <input value={f.nama_obat} onChange={set('nama_obat')} placeholder="Paracetamol 500 mg" />
        <label>Kategori</label>
        <select value={f.kategori} onChange={set('kategori')}>{KATEGORI.map((k) => <option key={k}>{k}</option>)}</select>
        <label>Satuan</label>
        <select value={f.satuan} onChange={set('satuan')}>{SATUAN.map((k) => <option key={k}>{k}</option>)}</select>
        <label>Stok awal</label>
        <input type="number" min="0" step="1" value={f.stok_awal} onChange={set('stok_awal')} />
        <label>Stok minimum</label>
        <input type="number" min="0" step="1" value={f.stok_minimum} onChange={set('stok_minimum')} />
        <label>Tanggal expired</label>
        <input type="date" min={hariIni()} value={f.tanggal_expired} onChange={set('tanggal_expired')} />
        {error && <p className="err" role="alert">{error}</p>}
        <div className="aksi">
          <button type="button" className="sekunder" onClick={onClose}>Batal</button>
          <button type="submit" disabled={loading}>{loading ? 'Menyimpan...' : 'Simpan'}</button>
        </div>
      </form>
    </div>
  );
}
