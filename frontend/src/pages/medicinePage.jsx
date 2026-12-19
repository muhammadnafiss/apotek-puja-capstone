import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, getCachedData, invalidateCache, setCachedData } from '../api.js';
import AppNavigation from '../components/AppNavigation.jsx';
import AddMedicineModal from '../components/AddMedicineModal.jsx';
import EditMedicineModal from '../components/EditMedicineModal.jsx';
import DeleteMedicineModal from '../components/DeleteMedicineModal.jsx';
import { downloadCsv } from '../utils/exportCsv.js';
import { RefreshCw, Plus, Search, X, Info, CheckCircle2, AlertTriangle, ArrowDownLeft, Pencil, Trash2, Archive, Download } from 'lucide-react';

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

function resolveMedicineStatus(item, expiry) {
  const stok = Number(item.stok_saat_ini) || 0;
  const min = Number(item.stok_minimum) || 0;
  if (stok <= 0) return 'habis';
  if (expiry.level === 'expired') return 'kedaluwarsa';
  if (stok <= min) return 'menipis';
  return 'aman';
}

function StatusBadge({ status, hampirKedaluwarsa = false, sisaHariEd = null }) {
  const normalized = String(status || '').toLowerCase();
  const label =
    normalized === 'aman'
      ? 'Aman'
      : normalized === 'menipis'
        ? 'Menipis'
        : normalized === 'habis'
          ? 'Habis'
          : normalized === 'kedaluwarsa'
            ? 'Kedaluwarsa'
            : 'Tidak diketahui';

  const warningTitle =
    typeof sisaHariEd === 'number'
      ? `Hampir kedaluwarsa (${sisaHariEd === 0 ? 'ED hari ini' : `ED ${sisaHariEd} hari lagi`})`
      : 'Hampir kedaluwarsa (ED ≤ 90 hari)';

  return (
    <span className="status-wrap">
      <span className={`status status-${normalized}`}>{label}</span>
      {hampirKedaluwarsa && normalized !== 'kedaluwarsa' && normalized !== 'habis' && (
        <span className="status-ed-warning" title={warningTitle} aria-label={warningTitle}>
          <AlertTriangle size={15} aria-hidden="true" />
        </span>
      )}
    </span>
  );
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
  const [searchParams] = useSearchParams();
  const initialStatus = ['semua', 'aman', 'menipis', 'habis', 'kedaluwarsa', 'ed_risiko'].includes(
    searchParams.get('status'),
  )
    ? searchParams.get('status')
    : 'semua';

  const initialCache = getCachedData('medicines');
  const [medicines, setMedicines] = useState(initialCache?.medicines ?? []);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [categoryFilter, setCategoryFilter] = useState('semua');
  const [loading, setLoading] = useState(!initialCache);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(initialCache?.lastUpdated ?? null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState(null);
  const [deletingTarget, setDeletingTarget] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  const loadMedicines = useCallback(async ({ force = false } = {}) => {
    if (!force && getCachedData('medicines')) return;
    setLoading(true);
    setError('');
    try {
      const result = await api('/obat');
      const rows = Array.isArray(result) ? result : [];
      const now = new Date();
      setMedicines(rows);
      setLastUpdated(now);
      setCachedData('medicines', { medicines: rows, lastUpdated: now });
    } catch (err) {
      setError(err.message || 'Gagal mengambil daftar obat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMedicines();
  }, [loadMedicines]);

  const normalizedMedicines = useMemo(
    () =>
      medicines.map((item) => {
        const expiry = getExpiryInfo(item.tanggal_ed);
        const computedStatus = resolveMedicineStatus(item, expiry);
        const hampirEd =
          (Number(item.stok_saat_ini) || 0) > 0 && expiry.level === 'soon';
        return {
          ...item,
          status: computedStatus,
          _expiry: expiry,
          hampir_kedaluwarsa: hampirEd,
          sisa_hari_ed: expiry.days,
        };
      }),
    [medicines],
  );

  const searchedMedicines = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('id-ID');
    return normalizedMedicines.filter((item) => {
      if (categoryFilter !== 'semua' && item.kategori !== categoryFilter) return false;
      if (!term) return true;
      return [item.nama, item.kode_obat, item.kategori, item.satuan, item.status]
        .some((val) => String(val ?? '').toLocaleLowerCase('id-ID').includes(term));
    });
  }, [normalizedMedicines, query, categoryFilter]);

  const counts = useMemo(() => ({
    semua: searchedMedicines.length,
    aman: searchedMedicines.filter((item) => item.status === 'aman').length,
    menipis: searchedMedicines.filter((item) => item.status === 'menipis').length,
    habis: searchedMedicines.filter((item) => item.status === 'habis').length,
    kedaluwarsa: searchedMedicines.filter((item) => item.status === 'kedaluwarsa').length,
    ed_risiko: searchedMedicines.filter((item) => item._expiry.level === 'expired' || item._expiry.level === 'soon').length,
  }), [searchedMedicines]);

  const filteredMedicines = useMemo(() => {
    if (statusFilter === 'semua') return searchedMedicines;
    if (statusFilter === 'ed_risiko') {
      return searchedMedicines
        .filter((item) => item._expiry.level === 'expired' || item._expiry.level === 'soon')
        .sort((a, b) => (a.tanggal_ed || '').localeCompare(b.tanggal_ed || ''));
    }
    return searchedMedicines.filter((item) => item.status === statusFilter);
  }, [searchedMedicines, statusFilter]);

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
            <div className="medicine-action-buttons">
              <Link className="refresh-button" to="/arsip">
                <span aria-hidden="true"><Archive size={14} aria-hidden="true" /></span>
                Arsip Obat
              </Link>
              <button
                className="refresh-button"
                type="button"
                onClick={() => loadMedicines({ force: true })}
                disabled={loading}
              >
                <span aria-hidden="true"><RefreshCw size={14} aria-hidden="true" /></span> {loading ? 'Memuat...' : 'Muat ulang'}
              </button>
              <button className="add-medicine-button" type="button" onClick={() => { setSuccessMsg(''); setShowAddModal(true); }}>
                <span aria-hidden="true"><Plus size={15} aria-hidden="true" /></span> Tambah Obat
              </button>
            </div>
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

        <section className={`medicine-summary ${counts.kedaluwarsa > 0 ? 'has-expired' : ''}`} aria-label="Ringkasan status obat">
          <div className="medicine-summary-item is-all">
            <span className="summary-metric"><span className="summary-dot all" /><b>{formatNumber(counts.semua)}</b></span>
            <span className="summary-label">Total jenis obat</span>
          </div>
          <div className="medicine-summary-item is-safe">
            <span className="summary-metric"><span className="summary-dot safe" /><b>{formatNumber(counts.aman)}</b></span>
            <span className="summary-label">Stok aman</span>
          </div>
          <div className="medicine-summary-item is-low">
            <span className="summary-metric"><span className="summary-dot low" /><b>{formatNumber(counts.menipis)}</b></span>
            <span className="summary-label">Stok menipis</span>
          </div>
          <div className="medicine-summary-item is-empty">
            <span className="summary-metric"><span className="summary-dot empty" /><b>{formatNumber(counts.habis)}</b></span>
            <span className="summary-label">Stok habis</span>
          </div>
          {counts.kedaluwarsa > 0 && (
            <div className="medicine-summary-item is-expired">
              <span className="summary-metric"><span className="summary-dot expired" /><b>{formatNumber(counts.kedaluwarsa)}</b></span>
              <span className="summary-label">Kedaluwarsa</span>
            </div>
          )}
        </section>

        <section className="panel medicine-catalog-panel">
          <div className="medicine-catalog-heading">
            <div><h2>Inventaris Obat</h2><p>Daftar persediaan obat yang tercatat di sistem</p></div>
            <div className="catalog-heading-actions">
              <span className="inventory-count">{formatNumber(filteredMedicines.length)} dari {formatNumber(medicines.length)} obat</span>
              <button
                type="button"
                className="export-csv-button"
                disabled={filteredMedicines.length === 0}
                onClick={() => {
                  const todayIso = new Date().toISOString().slice(0, 10);
                  downloadCsv(
                    `daftar-obat-apotek-puja-${todayIso}.csv`,
                    [
                      'Kode Obat',
                      'Nama Obat',
                      'Kategori',
                      'Satuan',
                      'Stok Saat Ini',
                      'Stok Minimum',
                      'Tanggal Kedaluwarsa',
                      'Status',
                    ],
                    filteredMedicines.map((item) => [
                      item.kode_obat || `ID-${item.id}`,
                      item.nama,
                      item.kategori || '',
                      item.satuan || '',
                      Number(item.stok_saat_ini) || 0,
                      Number(item.stok_minimum) || 0,
                      item.tanggal_ed ? String(item.tanggal_ed).slice(0, 10) : '',
                      item.status,
                    ]),
                  );
                }}
                title="Unduh daftar obat yang tampil saat ini ke format CSV"
              >
                <Download size={14} aria-hidden="true" />
                <span>Unduh CSV</span>
              </button>
            </div>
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
            <button className={`filter-button tone-aman ${statusFilter === 'aman' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('aman')}>Aman <span>{counts.aman}</span></button>
            <button className={`filter-button tone-menipis ${statusFilter === 'menipis' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('menipis')}>Menipis <span>{counts.menipis}</span></button>
            <button className={`filter-button tone-habis ${statusFilter === 'habis' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('habis')}>Habis <span>{counts.habis}</span></button>
            <button className={`filter-button tone-kedaluwarsa ${statusFilter === 'kedaluwarsa' ? 'selected' : ''}`} type="button" onClick={() => setStatusFilter('kedaluwarsa')}>Kedaluwarsa <span>{counts.kedaluwarsa}</span></button>
            <button
              className={`filter-button ${counts.ed_risiko > 0 ? 'has-alert' : ''} ${statusFilter === 'ed_risiko' ? 'selected' : ''}`}
              type="button"
              onClick={() => setStatusFilter('ed_risiko')}
            >
              <AlertTriangle size={13} aria-hidden="true" />
              ED ≤ 90 hari <span>{counts.ed_risiko}</span>
            </button>
          </div>

          {error && <div className="dashboard-error" role="alert"><strong>Daftar obat tidak dapat dimuat.</strong><span>{error}</span><button type="button" onClick={() => loadMedicines({ force: true })}>Coba lagi</button></div>}

          {loading && medicines.length === 0 ? (
            <div className="dashboard-loading" role="status"><span className="loading-spinner" /> Memuat daftar obat...</div>
          ) : (
            <>
              <div className="table-scroll">
                <table className="medicine-data-table">
                  <thead><tr><th>NAMA OBAT</th><th>KATEGORI</th><th>STOK SAAT INI</th><th>STOK MINIMUM</th><th>TANGGAL KEDALUWARSA</th><th>STATUS</th><th>AKSI</th></tr></thead>
                  <tbody>
                    {filteredMedicines.length ? filteredMedicines.map((item) => {
                      const expiry = item._expiry;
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
                          <td>
                            <StatusBadge
                              status={item.status}
                              hampirKedaluwarsa={item.hampir_kedaluwarsa}
                              sisaHariEd={item.sisa_hari_ed}
                            />
                          </td>
                          <td>
                            <div className="row-actions">
                              <button
                                type="button"
                                className="row-edit-button"
                                onClick={() => {
                                  setSuccessMsg('');
                                  setEditingMedicine(item);
                                }}
                              >
                                <Pencil size={13} aria-hidden="true" />
                                Edit
                              </button>
                              <Link
                                className="row-stock-link"
                                to={`/stok?obat_id=${item.id}&jenis=${item.status === 'kedaluwarsa' ? 'kedaluwarsa' : item.status === 'aman' ? 'keluar' : 'masuk'}`}
                                title={item.status === 'kedaluwarsa' ? 'Catat penarikan obat kedaluwarsa' : 'Catat perubahan stok'}
                              >
                                <ArrowDownLeft size={13} aria-hidden="true" />
                                {item.status === 'kedaluwarsa' ? 'Tarik ED' : 'Stok'}
                              </Link>
                              <button
                                type="button"
                                className="row-delete-button"
                                title={Number(item.stok_saat_ini) > 0 ? 'Kosongkan stok terlebih dahulu untuk menghapus obat' : 'Arsipkan / hapus obat'}
                                onClick={() => {
                                  setSuccessMsg('');
                                  setDeletingTarget({ medicine: item, mode: 'archive' });
                                }}
                              >
                                <Trash2 size={13} aria-hidden="true" />
                                Hapus
                              </button>
                            </div>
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

        <aside className="medicine-note">
          <div className="info-card-head">
            <span className="guidance-icon" aria-hidden="true"><Info size={16} /></span>
            <b>Informasi katalog</b>
          </div>
          <p>Data obat dan status persediaan diambil langsung dari backend. Status Aman, Menipis, dan Habis dihitung berdasarkan stok saat ini dibandingkan dengan batas minimum.</p>
        </aside>
      </main>
      <footer className="dashboard-footer"><span>Sistem Informasi Stok Obat Apotek Puja</span><span>DATA PERSEDIAAN TERINTEGRASI</span></footer>
      {showAddModal && (
        <AddMedicineModal
          onClose={() => setShowAddModal(false)}
          onSuccess={(msg) => {
            setSuccessMsg(msg);
            invalidateCache(['dashboard', 'medicines']);
            loadMedicines({ force: true });
          }}
        />
      )}
      {editingMedicine && (
        <EditMedicineModal
          medicine={editingMedicine}
          onClose={() => setEditingMedicine(null)}
          onSuccess={(msg, updatedObat) => {
            setSuccessMsg(msg);
            if (updatedObat) {
              setMedicines((current) => {
                const next = current
                  .map((m) => (m.id === updatedObat.id ? { ...m, ...updatedObat } : m))
                  .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
                setCachedData('medicines', { medicines: next, lastUpdated: new Date() });
                return next;
              });
              invalidateCache('dashboard');
            } else {
              invalidateCache(['dashboard', 'medicines']);
              loadMedicines({ force: true });
            }
          }}
        />
      )}
      {deletingTarget && (
        <DeleteMedicineModal
          medicine={deletingTarget.medicine}
          mode={deletingTarget.mode}
          onClose={() => setDeletingTarget(null)}
          onSuccess={(msg) => {
            setSuccessMsg(msg);
            invalidateCache(['dashboard', 'medicines', 'history']);
            loadMedicines({ force: true });
          }}
        />
      )}
    </div>
  );
}
