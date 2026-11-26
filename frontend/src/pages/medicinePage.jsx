import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, clearToken } from '../api.js';
import AppNavigation from '../components/AppNavigation.jsx';

function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value) || 0);
}

function StatusBadge({ status }) {
  const normalized = String(status || '').toLowerCase();
  const label = normalized === 'aman' ? 'Aman' : normalized === 'menipis' ? 'Menipis' : normalized === 'habis' ? 'Habis' : 'Tidak diketahui';
  return <span className={`status status-${normalized}`}>{label}</span>;
}

export default function MedicinePage() {
  const [medicines, setMedicines] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const navigate = useNavigate();

  const loadMedicines = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      // Mengambil katalog aktual dari Supabase melalui backend.
      const result = await api('/obat');
      setMedicines(Array.isArray(result) ? result : []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || 'Gagal mengambil daftar obat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadMedicines(); }, [loadMedicines]);

  const counts = useMemo(() => ({
    semua: medicines.length,
    aman: medicines.filter((item) => item.status === 'aman').length,
    menipis: medicines.filter((item) => item.status === 'menipis').length,
    habis: medicines.filter((item) => item.status === 'habis').length,
  }), [medicines]);

  const filteredMedicines = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('id-ID');
    return medicines.filter((item) => {
      const matchesQuery = !term || [item.nama, item.kategori, item.satuan, item.status]
        .some((value) => String(value ?? '').toLocaleLowerCase('id-ID').includes(term));
      const matchesStatus = statusFilter === 'semua' || item.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [medicines, query, statusFilter]);

  function handleLogout() {
    clearToken();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <AppNavigation />

      <main className="page-container medicines-page">
        <section className="page-title-row medicine-title-row">
          <div>
            <div className="eyebrow">KATALOG FARMASI TERINTEGRASI</div>
            <h1>Daftar Obat</h1>
            <p>Kelola dan pantau seluruh obat yang terdaftar di inventaris Apotek Puja.</p>
          </div>
          <div className="medicine-title-actions">
            <span className="sync-indicator"><i />{lastUpdated ? `Diperbarui ${lastUpdated.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : 'Sinkronisasi data'}</span>
            <button className="refresh-button" type="button" onClick={loadMedicines} disabled={loading}>
              <span aria-hidden="true">↻</span> {loading ? 'Memuat...' : 'Muat ulang'}
            </button>
          </div>
        </section>

        <section className="medicine-summary" aria-label="Ringkasan status obat">
          <div className="medicine-summary-main"><span className="summary-dot all" /> <b>{formatNumber(counts.semua)}</b><span>Total jenis obat</span></div>
          <div><span className="summary-dot safe" /> <b>{formatNumber(counts.aman)}</b><span>Stok aman</span></div>
          <div><span className="summary-dot low" /> <b>{formatNumber(counts.menipis)}</b><span>Stok menipis</span></div>
          <div><span className="summary-dot empty" /> <b>{formatNumber(counts.habis)}</b><span>Stok habis</span></div>
        </section>

        <section className="panel medicine-catalog-panel">
          <div className="medicine-catalog-heading">
            <div><h2>Inventaris Obat</h2><p>Daftar persediaan obat yang tercatat di sistem</p></div>
            <span className="inventory-count">{formatNumber(filteredMedicines.length)} dari {formatNumber(medicines.length)} obat</span>
          </div>

          <div className="medicine-toolbar">
            <label className="search-box medicine-search">
              <span aria-hidden="true">⌕</span>
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama obat, kategori, satuan, atau status..." aria-label="Cari obat" />
              {query && <button type="button" onClick={() => setQuery('')} aria-label="Hapus pencarian">×</button>}
            </label>
            <button className={`filter-button ${statusFilter === 'semua' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('semua')}>Semua <span>{counts.semua}</span></button>
            <button className={`filter-button ${statusFilter === 'aman' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('aman')}>Aman <span>{counts.aman}</span></button>
            <button className={`filter-button ${statusFilter === 'menipis' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('menipis')}>Menipis <span>{counts.menipis}</span></button>
            <button className={`filter-button ${statusFilter === 'habis' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('habis')}>Habis <span>{counts.habis}</span></button>
          </div>

          {error && <div className="dashboard-error" role="alert"><strong>Daftar obat tidak dapat dimuat.</strong><span>{error}</span><button type="button" onClick={loadMedicines}>Coba lagi</button></div>}

          {loading && medicines.length === 0 ? (
            <div className="dashboard-loading" role="status"><span className="loading-spinner" /> Memuat daftar obat...</div>
          ) : (
            <>
              <div className="table-scroll">
                <table className="medicine-data-table">
                  <thead><tr><th>NAMA OBAT</th><th>KATEGORI</th><th>STOK SAAT INI</th><th>STOK MINIMUM</th><th>TANGGAL KEDALUWARSA</th><th>STATUS</th></tr></thead>
                  <tbody>
                    {filteredMedicines.length ? filteredMedicines.map((item) => (
                      <tr key={item.id}>
                        <td className="medicine-name-cell"><strong>{item.nama}</strong><small>ID Obat: {item.id}</small></td>
                        <td>{item.kategori || '—'}</td>
                        <td><strong className={item.status === 'habis' ? 'stock-zero' : 'stock-value'}>{formatNumber(item.stok_saat_ini)} {item.satuan || 'unit'}</strong></td>
                        <td>{formatNumber(item.stok_minimum)} {item.satuan || 'unit'}</td>
                        <td>{item.tanggal_ed ? new Date(`${item.tanggal_ed}T00:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                        <td><StatusBadge status={item.status} /></td>
                      </tr>
                    )) : (
                      <tr><td className="table-empty" colSpan="6">{medicines.length ? 'Tidak ada obat yang sesuai dengan pencarian atau filter.' : 'Belum ada data obat yang terdaftar.'}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="medicine-table-footer">
                <span>Menampilkan <b>{filteredMedicines.length}</b> dari <b>{medicines.length}</b> jenis obat</span>
                <button type="button" onClick={() => { setQuery(''); setStatusFilter('semua'); }}>Reset pencarian & filter</button>
              </div>
            </>
          )}
        </section>

        <aside className="medicine-note"><span aria-hidden="true">ⓘ</span><div><b>Informasi katalog</b><p>Data obat dan status persediaan diambil langsung dari backend. Status Aman, Menipis, dan Habis dihitung berdasarkan stok saat ini dibandingkan dengan batas minimum.</p></div></aside>
      </main>
      <footer className="dashboard-footer"><span>Sistem Informasi Stok Obat Apotek Puja</span><span>DATA PERSEDIAAN TERINTEGRASI</span></footer>
    </div>
  );
}
