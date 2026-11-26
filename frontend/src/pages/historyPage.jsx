import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { clearToken } from '../api.js';
import AppNavigation from '../components/AppNavigation.jsx';

function today() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function HistoryPage() {
  const [type, setType] = useState('semua');
  const [query, setQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const navigate = useNavigate();
  const hasFilters = useMemo(() => Boolean(query || type !== 'semua' || startDate || endDate), [query, type, startDate, endDate]);

  function resetFilters() {
    setType('semua'); setQuery(''); setStartDate(''); setEndDate('');
  }
  function handleLogout() {
    clearToken(); navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <AppNavigation />

      <main className="page-container history-page">
        <section className="page-title-row history-title-row">
          <div>
            <div className="eyebrow">AUDIT PERGERAKAN PERSEDIAAN</div>
            <h1>Riwayat Transaksi</h1>
            <p>Pantau catatan stok masuk dan stok keluar yang dilakukan di Apotek Puja.</p>
          </div>
          <Link className="refresh-button history-add-link" to="/stok"><span aria-hidden="true">＋</span> Catat Transaksi</Link>
        </section>

        <section className="history-summary" aria-label="Ringkasan riwayat transaksi">
          <div className="history-summary-icon">▤</div>
          <div><strong>Riwayat persediaan</strong><p>Gunakan pencarian dan filter untuk menelusuri transaksi berdasarkan obat, jenis, atau tanggal.</p></div>
          <span className="history-status-pill">CATATAN TRANSAKSI</span>
        </section>

        <section className="panel history-panel">
          <div className="history-panel-heading">
            <div><h2>Semua Transaksi</h2><p>Daftar aktivitas perubahan stok obat</p></div>
            <button className="history-reset-button" type="button" onClick={resetFilters} disabled={!hasFilters}>↺ Reset filter</button>
          </div>

          <div className="history-filters">
            <label className="search-box history-search"><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama obat atau keterangan..." aria-label="Cari nama obat atau keterangan" /></label>
            <label className="history-filter-field"><span>Jenis transaksi</span><select value={type} onChange={(event) => setType(event.target.value)}><option value="semua">Semua jenis</option><option value="masuk">Stok masuk</option><option value="keluar">Stok keluar</option></select></label>
            <label className="history-filter-field"><span>Dari tanggal</span><input type="date" value={startDate} max={endDate || today()} onChange={(event) => setStartDate(event.target.value)} /></label>
            <label className="history-filter-field"><span>Sampai tanggal</span><input type="date" value={endDate} min={startDate || undefined} max={today()} onChange={(event) => setEndDate(event.target.value)} /></label>
          </div>

          <div className="history-table-wrap">
            <table className="history-table">
              <thead><tr><th>TANGGAL</th><th>NAMA OBAT</th><th>JENIS</th><th>JUMLAH</th><th>KETERANGAN</th><th>PETUGAS</th></tr></thead>
              <tbody><tr><td className="history-empty-cell" colSpan="6">
                <div className="history-empty-state"><span className="history-empty-icon">▤</span><strong>Riwayat transaksi belum tersedia</strong><p>Data riwayat akan ditampilkan setelah endpoint pembacaan transaksi tersedia dan terhubung ke sistem.</p><Link to="/stok">Buat transaksi stok <span aria-hidden="true">→</span></Link></div>
              </td></tr></tbody>
            </table>
          </div>
          <div className="history-table-footer"><span>Belum ada data transaksi untuk ditampilkan</span><span>Halaman 1</span></div>
        </section>

        <aside className="medicine-note history-note"><span aria-hidden="true">ⓘ</span><div><b>Informasi data</b><p>Filter dan tabel ini merupakan tampilan antarmuka. Riwayat aktual belum ditampilkan karena backend pada source yang diperiksa belum menyediakan endpoint GET untuk membaca transaksi stok.</p></div></aside>
      </main>
      <footer className="dashboard-footer"><span>Sistem Informasi Stok Obat Apotek Puja</span><span>DATA PERSEDIAAN TERINTEGRASI</span></footer>
    </div>
  );
}
