import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import AppNavigation from '../components/AppNavigation.jsx';
import AddMedicineModal from '../components/AddMedicineModal.jsx';
import { RefreshCw, Plus, Search, X, Info, CheckCircle2, AlertTriangle, ArrowDownLeft } from 'lucide-react';

function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value) || 0);
}

function getExpiryInfo(tanggalEd) {
  if (!tanggalEd) return { level: 'none', days: null, label: '—' };
  const edDate = new Date(`${tanggalEd}T00:00:00`);
  if (Number.isNaN(edDate.getTime())) return { level: 'none', days: null, label: '—' };
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.ceil((edDate.getTime() - todayStart.getTime()) / 86400000);
  const formatted = edDate.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  if (diffDays < 0) {
    return { level: 'expired', days: diffDays, label: formatted, badge: 'Kedaluwarsa' };
  }
  if (diffDays <= 90) {
    return {
      level: 'soon',
      days: diffDays,
      label: formatted,
      badge: diffDays === 0 ? 'ED hari ini' : `ED ${diffDays} hari`,
    };
  }
  return { level: 'ok', days: diffDays, label: formatted, badge: null };
}

function StatusBadge({ status }) {
  const normalized = String(status || '').toLowerCase();
  const label = normalized === 'aman' ? 'Aman' : normalized === 'menipis' ? 'Menipis' : normalized === 'habis' ? 'Habis' : 'Tidak diketahui';
  return <span className={`status status-${normalized}`}>{label}</span>;
}

const KATEGORI_BAKU = [
  'Tablet/Kapsul/Kaplet',
  'Sirup/Cair',
  'Injeksi',
  'Salep/Krim',
  'Obat Tetes',
  'Alkes/Lainnya',
];

export default function MedicinePage() {
  const [medicines, setMedicines] = useState([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [categoryFilter, setCategoryFilter] = useState('semua');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

    const loadMedicines = useCallback(async (search = '', kategori = 'semua') => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (kategori && kategori !== 'semua') params.set('kategori', kategori);

      const qs = params.toString();
      const result = await api(qs ? `/obat?${qs}` : '/obat');
      setMedicines(Array.isArray(result) ? result : []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || 'Gagal mengambil daftar obat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMedicines(query, categoryFilter);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, categoryFilter, loadMedicines]);

  const counts = useMemo(() => ({
    semua: medicines.length,
    aman: medicines.filter((item) => item.status === 'aman').length,
    menipis: medicines.filter((item) => item.status === 'menipis').length,
    habis: medicines.filter((item) => item.status === 'habis').length,
    ed_risiko: medicines.filter((item) => {
      const info = getExpiryInfo(item.tanggal_ed);
      return info.level === 'expired' || info.level === 'soon';
    }).length,
  }), [medicines]);

  const filteredMedicines = useMemo(() => {
    if (statusFilter === 'semua') return medicines;
    if (statusFilter === 'ed_risiko') {
      return medicines
        .filter((item) => {
          const info = getExpiryInfo(item.tanggal_ed);
          return info.level === 'expired' || info.level === 'soon';
        })
        .sort((a, b) => (a.tanggal_ed || '').localeCompare(b.tanggal_ed || ''));
    }
    return medicines.filter((item) => item.status === statusFilter);
  }, [medicines, statusFilter]);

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
            <button className="refresh-button" type="button" onClick={() => loadMedicines(query, categoryFilter)} disabled={loading}>
              <span aria-hidden="true"><RefreshCw size={14} aria-hidden="true" /></span> {loading ? 'Memuat...' : 'Muat ulang'}
            </button>
            <button className="add-medicine-button" type="button" onClick={() => { setSuccessMsg(''); setShowAddModal(true); }}>
              <span aria-hidden="true"><Plus size={15} aria-hidden="true" /></span> Tambah Obat
            </button>
          </div>
        </section>

        {successMsg && (
          <div className="success-banner" role="status">
            <span className="success-banner-text">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{successMsg}</span>
            </span>
            <button type="button" onClick={() => setSuccessMsg('')} aria-label="Tutup notifikasi"><X size={16} /></button>
          </div>
        )}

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
              <span aria-hidden="true"><Search size={15} /></span>
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama obat, kategori, satuan, atau status..." aria-label="Cari obat" />
              {query && <button type="button" onClick={() => setQuery('')} aria-label="Hapus pencarian"><X size={15} /></button>}
            </label>
            <select
              className="category-select"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              aria-label="Filter kategori obat"
            >
              <option value="semua">Semua Kategori</option>
              {KATEGORI_BAKU.map((kat) => (
                <option key={kat} value={kat}>{kat}</option>
              ))}
            </select>
            <button className={`filter-button ${statusFilter === 'semua' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('semua')}>Semua <span>{counts.semua}</span></button>
            <button className={`filter-button ${statusFilter === 'aman' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('aman')}>Aman <span>{counts.aman}</span></button>
            <button className={`filter-button ${statusFilter === 'menipis' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('menipis')}>Menipis <span>{counts.menipis}</span></button>
            <button className={`filter-button ${statusFilter === 'habis' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('habis')}>Habis <span>{counts.habis}</span></button>
            <button
              className={`filter-button ${counts.ed_risiko > 0 ? 'has-alert' : ''} ${statusFilter === 'ed_risiko' ? 'selected' : ''}`}
              type="button"
              onClick={() => setStatusFilter('ed_risiko')}
            >
              <AlertTriangle size={13} aria-hidden="true" />
              ED ≤ 90 hari <span>{counts.ed_risiko}</span>
            </button>
          </div>

          {error && <div className="dashboard-error" role="alert"><strong>Daftar obat tidak dapat dimuat.</strong><span>{error}</span><button type="button" onClick={() => loadMedicines(query, categoryFilter)}>Coba lagi</button></div>}

          {loading && medicines.length === 0 ? (
            <div className="dashboard-loading" role="status"><span className="loading-spinner" /> Memuat daftar obat...</div>
          ) : (
            <>
              <div className="table-scroll">
                <table className="medicine-data-table">
                  <thead><tr><th>NAMA OBAT</th><th>KATEGORI</th><th>STOK SAAT INI</th><th>STOK MINIMUM</th><th>TANGGAL KEDALUWARSA</th><th>STATUS</th><th>AKSI</th></tr></thead>
                  <tbody>
                    {filteredMedicines.length ? filteredMedicines.map((item) => {
                      const expiry = getExpiryInfo(item.tanggal_ed);
                      return (
                        <tr key={item.id}>
                          <td className="medicine-name-cell"><strong>{item.nama}</strong><small>{item.kode_obat || `ID Obat: ${item.id}`}</small></td>
                          <td>{item.kategori || '—'}</td>
                          <td><strong className={item.status === 'habis' ? 'stock-zero' : 'stock-value'}>{formatNumber(item.stok_saat_ini)} {item.satuan || 'unit'}</strong></td>
                          <td>{formatNumber(item.stok_minimum)} {item.satuan || 'unit'}</td>
                          <td>
                            <div className="expiry-cell">
                              <span className={expiry.level === 'expired' ? 'expiry-date-expired' : expiry.level === 'soon' ? 'expiry-date-soon' : ''}>
                                {expiry.label}
                              </span>
                              {expiry.badge && (
                                <span className={`expiry-badge is-${expiry.level}`}>
                                  {expiry.badge}
                                </span>
                              )}
                            </div>
                          </td>
                          <td><StatusBadge status={item.status} /></td>
                          <td>
                            <Link
                              className="row-stock-link"
                              to={`/stok?obat_id=${item.id}&jenis=${item.status === 'aman' ? 'keluar' : 'masuk'}`}
                            >
                              <ArrowDownLeft size={13} aria-hidden="true" />
                              Catat stok
                            </Link>
                          </td>
                        </tr>
                      );
                    }) : (
                      <tr><td className="table-empty" colSpan="7">{(query.trim() || categoryFilter !== 'semua' || statusFilter !== 'semua') ? 'Obat tidak ditemukan untuk pencarian atau filter ini.' : 'Belum ada data obat yang terdaftar.'}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="medicine-table-footer">
                <span>Menampilkan <b>{filteredMedicines.length}</b> dari <b>{medicines.length}</b> jenis obat</span>
                <button type="button" onClick={() => { setQuery(''); setCategoryFilter('semua'); setStatusFilter('semua'); }}>Reset pencarian & filter</button>
              </div>
            </>
          )}
        </section>

        <aside className="medicine-note"><span aria-hidden="true"><Info size={18} aria-hidden="true" /></span><div><b>Informasi katalog</b><p>Data obat dan status persediaan diambil langsung dari backend. Status Aman, Menipis, dan Habis dihitung berdasarkan stok saat ini dibandingkan dengan batas minimum.</p></div></aside>
      </main>
      <footer className="dashboard-footer"><span>Sistem Informasi Stok Obat Apotek Puja</span><span>DATA PERSEDIAAN TERINTEGRASI</span></footer>
      {showAddModal && (
        <AddMedicineModal
          onClose={() => setShowAddModal(false)}
          onSuccess={(msg) => {
            setSuccessMsg(msg);
            loadMedicines(query, categoryFilter);
          }}
        />
      )}
    </div>
  );
}
