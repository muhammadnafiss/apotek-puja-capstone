import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, invalidateCache } from '../api.js';
import AppNavigation from '../components/AppNavigation.jsx';
import DeleteMedicineModal from '../components/DeleteMedicineModal.jsx';
import {
  Archive,
  ArrowDownLeft,
  CheckCircle2,
  Info,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';

const KATEGORI_BAKU = [
  'Tablet/Kapsul/Kaplet',
  'Sirup/Cair',
  'Injeksi',
  'Salep/Krim',
  'Obat Tetes',
  'Alkes/Lainnya',
];

function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value) || 0);
}

export default function ArchivePage() {
  const navigate = useNavigate();
  const [archivedMedicines, setArchivedMedicines] = useState([]);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('semua');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [restoringId, setRestoringId] = useState(null);
  const [restoringMode, setRestoringMode] = useState(null);
  const [deletingTarget, setDeletingTarget] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  const loadArchivedMedicines = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await api('/obat/arsip');
      setArchivedMedicines(Array.isArray(result) ? result : []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || 'Gagal mengambil daftar arsip obat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArchivedMedicines();
  }, [loadArchivedMedicines]);

  const filteredArchived = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('id-ID');
    return archivedMedicines.filter((item) => {
      if (categoryFilter !== 'semua' && item.kategori !== categoryFilter) return false;
      if (!term) return true;
      return [item.nama, item.kode_obat, item.kategori, item.satuan].some((val) =>
        String(val ?? '')
          .toLocaleLowerCase('id-ID')
          .includes(term),
      );
    });
  }, [archivedMedicines, query, categoryFilter]);

  async function handleRestore(item, { redirectToStockIn = false } = {}) {
    setRestoringId(item.id);
    setRestoringMode(redirectToStockIn ? 'stock' : 'restore');
    setError('');
    setSuccessMsg('');
    try {
      const res = await api(`/obat/${item.id}/pulihkan`, { method: 'POST' });
      invalidateCache(['dashboard', 'medicines', 'history']);
      if (redirectToStockIn) {
        navigate(`/stok?obat_id=${item.id}&jenis=masuk`);
        return;
      }
      setSuccessMsg(res.message || `Obat ${item.nama} berhasil dipulihkan ke daftar aktif.`);
      await loadArchivedMedicines();
    } catch (err) {
      setError(err.message || 'Gagal memulihkan obat dari arsip.');
    } finally {
      setRestoringId(null);
      setRestoringMode(null);
    }
  }

  return (
    <div className="app-shell">
      <AppNavigation />

      <main className="page-container medicines-page">
        <section className="page-title-row medicine-title-row">
          <div>
            <div className="eyebrow">ARSIP KATALOG</div>
            <h1>Arsip Obat</h1>
            <p>
              Kelola data obat yang telah dihapus sementara. Pulihkan kembali saat barang baru masuk,
              atau hapus permanen jika tidak lagi digunakan.
            </p>
          </div>
          <div className="medicine-title-actions">
            <span className="sync-indicator">
              <i />
              {lastUpdated
                ? `Diperbarui ${lastUpdated.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
                : 'Sinkronisasi data'}
            </span>
            <div className="archive-action-buttons">
              <button
                className="refresh-button"
                type="button"
                onClick={loadArchivedMedicines}
                disabled={loading}
              >
                <span aria-hidden="true">
                  <RefreshCw size={14} />
                </span>
                {loading ? 'Memuat...' : 'Muat ulang'}
              </button>
              <Link className="refresh-button" to="/obat">
                <span aria-hidden="true">
                  <Archive size={14} />
                </span>
                Daftar Aktif
              </Link>
            </div>
          </div>
        </section>

        {successMsg && (
          <div className="success-banner" role="status">
            <span className="success-banner-text">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{successMsg}</span>
            </span>
            <button type="button" onClick={() => setSuccessMsg('')} aria-label="Tutup notifikasi">
              <X size={16} />
            </button>
          </div>
        )}

        <section className="panel medicine-catalog-panel">
          <div className="medicine-catalog-heading">
            <div>
              <h2>Daftar Obat Diarsipkan</h2>
              <p>Riwayat transaksi obat di bawah ini tetap tersimpan hingga dihapus permanen</p>
            </div>
            <span className="inventory-count">
              {formatNumber(filteredArchived.length)} dari {formatNumber(archivedMedicines.length)} obat
            </span>
          </div>

          <div className="medicine-toolbar">
            <label className="search-box medicine-search">
              <span aria-hidden="true">
                <Search size={15} />
              </span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari nama, kode, kategori, atau satuan obat arsip..."
                aria-label="Cari obat arsip"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Hapus pencarian"
                >
                  <X size={15} />
                </button>
              )}
            </label>
            <select
              className="category-select"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              aria-label="Filter kategori arsip obat"
            >
              <option value="semua">Semua Kategori</option>
              {KATEGORI_BAKU.map((kat) => (
                <option key={kat} value={kat}>
                  {kat}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div className="dashboard-error" role="alert">
              <strong>Arsip obat tidak dapat dimuat.</strong>
              <span>{error}</span>
              <button type="button" onClick={loadArchivedMedicines}>
                Coba lagi
              </button>
            </div>
          )}

          {loading && archivedMedicines.length === 0 ? (
            <div className="dashboard-loading" role="status">
              <span className="loading-spinner" /> Memuat arsip obat...
            </div>
          ) : (
            <>
              <div className="table-scroll">
                <table className="medicine-data-table">
                  <thead>
                    <tr>
                      <th>NAMA OBAT</th>
                      <th>KATEGORI</th>
                      <th>SATUAN</th>
                      <th>TANGGAL DIARSIPKAN</th>
                      <th>AKSI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredArchived.length ? (
                      filteredArchived.map((item) => {
                        const isBusy = restoringId === item.id;
                        return (
                          <tr key={item.id}>
                            <td className="medicine-name-cell">
                              <strong>{item.nama}</strong>
                              <small>{item.kode_obat || `ID Obat: ${item.id}`}</small>
                            </td>
                            <td>{item.kategori || '—'}</td>
                            <td>{item.satuan || '—'}</td>
                            <td>
                              {item.deleted_at
                                ? new Date(item.deleted_at).toLocaleDateString('id-ID', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                  })
                                : '—'}
                            </td>
                            <td>
                              <div className="row-actions">
                                <button
                                  type="button"
                                  className="row-edit-button"
                                  disabled={isBusy}
                                  onClick={() => handleRestore(item)}
                                  title="Aktifkan kembali obat ke Daftar Obat"
                                >
                                  <RotateCcw size={13} aria-hidden="true" />
                                  {isBusy && restoringMode === 'restore' ? 'Memulihkan...' : 'Pulihkan'}
                                </button>
                                <button
                                  type="button"
                                  className="row-stock-link"
                                  disabled={isBusy}
                                  onClick={() => handleRestore(item, { redirectToStockIn: true })}
                                  title="Pulihkan obat lalu langsung catat stok masuk baru"
                                >
                                  <ArrowDownLeft size={13} aria-hidden="true" />
                                  {isBusy && restoringMode === 'stock' ? 'Membuka...' : 'Pulihkan & Masuk'}
                                </button>
                                <button
                                  type="button"
                                  className="row-delete-button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setSuccessMsg('');
                                    setDeletingTarget(item);
                                  }}
                                >
                                  <Trash2 size={13} aria-hidden="true" />
                                  Hapus Permanen
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td className="table-empty" colSpan="5">
                          {query.trim() || categoryFilter !== 'semua'
                            ? 'Obat arsip tidak ditemukan untuk pencarian atau filter ini.'
                            : 'Belum ada obat yang diarsipkan.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="medicine-table-footer">
                <span>
                  Menampilkan <b>{filteredArchived.length}</b> dari <b>{archivedMedicines.length}</b>{' '}
                  obat diarsipkan
                </span>
                {(query.trim() || categoryFilter !== 'semua') && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setCategoryFilter('semua');
                    }}
                  >
                    Reset pencarian & filter
                  </button>
                )}
              </div>
            </>
          )}
        </section>

        <aside className="medicine-note">
          <div className="info-card-head">
            <span className="guidance-icon" aria-hidden="true">
              <Info size={16} />
            </span>
            <b>Informasi arsip obat</b>
          </div>
          <p>
            Obat yang dihapus dari Daftar Obat akan masuk ke sini terlebih dahulu (soft delete) agar
            riwayat transaksinya tetap aman dan mudah dipulihkan jika barang baru masuk lagi. Gunakan{' '}
            <b>Hapus Permanen</b> hanya jika ingin menghapus data beserta seluruh riwayat transaksinya
            dari database.
          </p>
        </aside>
      </main>

      <footer className="dashboard-footer">
        <span>Sistem Informasi Stok Obat Apotek Puja</span>
        <span>DATA PERSEDIAAN TERINTEGRASI</span>
      </footer>

      {deletingTarget && (
        <DeleteMedicineModal
          medicine={deletingTarget}
          mode="permanent"
          onClose={() => setDeletingTarget(null)}
          onSuccess={(msg) => {
            setSuccessMsg(msg);
            invalidateCache(['dashboard', 'medicines', 'history']);
            loadArchivedMedicines();
          }}
        />
      )}
    </div>
  );
}
