import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, clearToken } from '../api.js';
import StokForm from '../components/StokForm.jsx';
import ObatForm, { KATEGORI } from '../components/ObatForm.jsx';

const WARNA = { aman: '#1f7a5a', menipis: '#d68910', habis: '#c0392b' };
const fmtTgl = (s) => (s ? s.split('-').reverse().join('/') : '-');

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [daftar, setDaftar] = useState([]);
  const [error, setError] = useState('');
  const [pesan, setPesan] = useState('');
  const [q, setQ] = useState('');
  const [kategori, setKategori] = useState('');
  const [status, setStatus] = useState('');
  const [stokObat, setStokObat] = useState(null);
  const [tambah, setTambah] = useState(false);
  const [prediksi, setPrediksi] = useState({});

  const muatDashboard = useCallback(() => api('/dashboard').then(setData).catch((e) => setError(e.message)), []);

  const muatDaftar = useCallback(() => {
    const p = new URLSearchParams();
    if (q.trim()) p.set('q', q.trim());
    if (kategori) p.set('kategori', kategori);
    if (status) p.set('status', status);
    return api(`/obat?${p}`).then(setDaftar).catch((e) => setError(e.message));
  }, [q, kategori, status]);

  useEffect(() => { muatDashboard(); }, [muatDashboard]);
  useEffect(() => { const t = setTimeout(muatDaftar, 250); return () => clearTimeout(t); }, [muatDaftar]);

  function selesai(msg) {
    setStokObat(null); setTambah(false); setPesan(msg); setError('');
    muatDashboard(); muatDaftar();
    setTimeout(() => setPesan(''), 4000);
  }

  async function cekPrediksi(o) {
    setPrediksi((p) => ({ ...p, [o.id]: { memuat: true } }));
    try { const r = await api(`/obat/${o.id}/prediksi`); setPrediksi((p) => ({ ...p, [o.id]: r })); }
    catch (e) { setPrediksi((p) => ({ ...p, [o.id]: { tersedia: false, alasan: e.message } })); }
  }

  const r = data?.ringkasan;
  const pie = r ? ['aman', 'menipis', 'habis'].map((k) => ({ name: k, value: r[k] })).filter((x) => x.value > 0) : [];
  const harian = (data?.pemakaian_harian || []).map((h) => ({ ...h, tanggal: fmtTgl(h.tanggal).slice(0, 5) }));

  return (
    <>
      <div className="bar">
        <b>Apotek Puja — Stok Obat</b>
        <button className="sekunder" onClick={() => { clearToken(); window.location.href = '/login'; }}>Keluar</button>
      </div>
      <div className="wrap">
        {error && <p className="err" role="alert">{error}</p>}
        {pesan && <p className="ok" role="status">{pesan}</p>}
        {!data && !error && <p>Memuat...</p>}
        {r && (<>
          <div className="kartu-grid">
            <div className="kartu"><span>Total obat</span><b>{r.total_obat}</b></div>
            <div className="kartu aman"><span>Aman</span><b>{r.aman}</b></div>
            <div className="kartu menipis"><span>Menipis</span><b>{r.menipis}</b></div>
            <div className="kartu habis"><span>Habis</span><b>{r.habis}</b></div>
          </div>
          <div className="grid2">
            <div className="panel">
              <h3>Status stok</h3>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={pie} dataKey="value" nameKey="name" outerRadius={80} label>
                    {pie.map((x) => <Cell key={x.name} fill={WARNA[x.name]} />)}
                  </Pie>
                  <Tooltip /><Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="panel">
              <h3>Transaksi 30 hari terakhir</h3>
              {harian.length === 0 ? <p>Belum ada transaksi.</p> : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={harian}>
                    <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="tanggal" /><YAxis /><Tooltip /><Legend />
                    <Bar dataKey="masuk" fill="#1f7a5a" /><Bar dataKey="keluar" fill="#c0392b" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
          {data.mendekati_expired.length > 0 && (
            <div className="panel">
              <h3>Mendekati expired (≤ 90 hari)</h3>
              <ul>{data.mendekati_expired.map((o) => <li key={o.id}>{o.nama_obat} — {fmtTgl(o.tanggal_expired)} (stok {o.stok_tersedia})</li>)}</ul>
            </div>
          )}
        </>)}

        <div className="panel">
          <div className="baris">
            <h2>Daftar Obat</h2>
            <button onClick={() => setTambah(true)}>+ Tambah Obat</button>
          </div>
          <div className="filter">
            <input placeholder="Cari nama / kategori..." value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={kategori} onChange={(e) => setKategori(e.target.value)}>
              <option value="">Semua kategori</option>{KATEGORI.map((k) => <option key={k}>{k}</option>)}
            </select>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua status</option><option value="aman">Aman</option><option value="menipis">Menipis</option><option value="habis">Habis</option>
            </select>
          </div>
          <div className="tabel-wrap">
            <table>
              <thead><tr><th>ID</th><th>Nama obat</th><th>Kategori</th><th>Stok</th><th>Min</th><th>Status</th><th>Expired</th><th>Prediksi</th><th></th></tr></thead>
              <tbody>
                {daftar.length === 0 && <tr><td colSpan="9">Tidak ada obat yang cocok.</td></tr>}
                {daftar.map((o) => {
                  const p = prediksi[o.id];
                  return (
                    <tr key={o.id}>
                      <td>{o.id_obat}</td><td>{o.nama_obat}</td><td>{o.kategori}</td>
                      <td>{o.stok_tersedia} {o.satuan}</td><td>{o.stok_minimum}</td>
                      <td><span className={`badge ${o.status_stok}`}>{o.status_stok}</span></td>
                      <td>{fmtTgl(o.tanggal_expired)}</td>
                      <td>
                        {!p && <button className="sekunder kecil" onClick={() => cekPrediksi(o)}>Cek</button>}
                        {p?.memuat && 'Memuat...'}
                        {p && !p.memuat && (p.tersedia ? `~${p.perkiraan_sisa_hari} hari${p.status === 'contoh' ? ' (contoh)' : ''}` : <small title={p.alasan}>tidak tersedia</small>)}
                      </td>
                      <td><button className="kecil" onClick={() => setStokObat(o)}>Update stok</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {stokObat && <StokForm obat={stokObat} onClose={() => setStokObat(null)} onSaved={selesai} />}
      {tambah && <ObatForm onClose={() => setTambah(false)} onSaved={selesai} />}
    </>
  );
}
