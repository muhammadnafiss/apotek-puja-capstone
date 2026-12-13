import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getCachedData, setCachedData } from '../api.js';
import AppNavigation from '../components/AppNavigation.jsx';
import StockChart from '../components/StockChart.jsx';
import {
  Package,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Sparkles,
  ArrowRight,
  Search,
  X,
  Clock,
} from 'lucide-react';

function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value) || 0);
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

function PredictionBadge({ item, predictionAvailable }) {
  if (item.status === 'kedaluwarsa') {
    return <span className="prediction-pill is-urgent">Perlu ditarik (ED)</span>;
  }

  if (!predictionAvailable) {
    return <span className="prediction-pill is-muted">Tidak tersedia</span>;
  }

  if (item.status === 'habis') {
    return <span className="prediction-pill is-urgent">0 hari</span>;
  }

  const pred = item.prediksi;
  if (pred?.status === 'kedaluwarsa') {
    return <span className="prediction-pill is-urgent">Perlu ditarik (ED)</span>;
  }
  if (!pred || pred.status === 'tidak_dimodelkan') {
    return <span className="prediction-pill is-muted">Belum dimodelkan</span>;
  }

  if (pred.status === 'data_tidak_cukup') {
    return <span className="prediction-pill is-muted">Data belum cukup</span>;
  }

  if (pred.status === 'tanpa_pemakaian') {
    return <span className="prediction-pill is-safe">&gt; 365 hari</span>;
  }

  if (typeof pred.perkiraan_sisa_hari === 'number') {
    const hari = pred.perkiraan_sisa_hari;
    const tone = hari <= 7 ? 'is-urgent' : hari <= 14 ? 'is-warning' : 'is-safe';
    return (
      <span className={`prediction-pill ${tone}`} title={pred.model ? `Model: ${pred.model}` : undefined}>
        ± {formatNumber(hari)} hari
      </span>
    );
  }

  return <span className="prediction-pill is-muted">Tidak tersedia</span>;
}

function StatCard({ label, value, note, tone, symbol }) {
  return (
    <article className={`stat-card ${tone}`}>
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-symbol" aria-hidden="true">{symbol}</span>
      </div>
      <div className="stat-value">{formatNumber(value)}</div>
      <div className="stat-note">{note}</div>
    </article>
  );
}

export default function DashboardPage() {
  const initialCache = getCachedData('dashboard');
  const [data, setData] = useState(initialCache?.data ?? null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!initialCache);
  const [query, setQuery] = useState('');
  const [lastUpdated, setLastUpdated] = useState(initialCache?.lastUpdated ?? null);

  const loadDashboard = useCallback(async ({ force = false } = {}) => {
    if (!force && getCachedData('dashboard')) return;
    setLoading(true);
    setError('');
    try {
      const fastResult = await api('/dashboard?fast=1');
      const now = new Date();
      setData(fastResult);
      setLastUpdated(now);
      setCachedData('dashboard', { data: fastResult, lastUpdated: now });
      if (Array.isArray(fastResult?.obat)) {
        setCachedData('medicines', { medicines: fastResult.obat, lastUpdated: now });
      }
      setLoading(false);

      // Muat Gemini AI & prediksi ML di latar belakang tanpa memblokir layar
      api('/dashboard/insights')
        .then((insights) => {
          setData((current) => {
            if (!current) return current;
            const byId = insights?.prediksi_by_id || {};
            const merged = {
              ...current,
              analisis: insights?.analisis || current.analisis,
              prediksi_meta: insights?.prediksi_meta || current.prediksi_meta,
              obat: Array.isArray(current.obat)
                ? current.obat.map((item) => ({
                    ...item,
                    prediksi: byId[item.id] ?? item.prediksi ?? null,
                  }))
                : current.obat,
            };
            setCachedData('dashboard', { data: merged, lastUpdated: now });
            return merged;
          });
        })
        .catch(() => {});
    } catch (err) {
      setError(err.message || 'Gagal memuat data dashboard.');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const medicines = Array.isArray(data?.obat) ? data.obat : [];
  const summary = data?.ringkasan || { total_obat: medicines.length, aman: 0, menipis: 0, habis: 0, kedaluwarsa: 0 };
  const analisis = data?.analisis || null;
  const predictionMeta = data?.prediksi_meta || null;
  const predictionAvailable = Boolean(predictionMeta?.tersedia);

  const filteredMedicines = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('id-ID');
    if (!term) return medicines;
    return medicines.filter((item) =>
      [item.nama, item.kategori, item.satuan, item.status]
        .some((value) => String(value ?? '').toLocaleLowerCase('id-ID').includes(term))
    );
  }, [medicines, query]);

  const statusOrder = { kedaluwarsa: 0, habis: 1, menipis: 2 };
  const attentionMedicines = medicines
    .filter((item) => item.status === 'kedaluwarsa' || item.status === 'menipis' || item.status === 'habis')
    .sort((a, b) => (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9));
  const totalSafe = summary.total_obat || 0;
  const amanPct = totalSafe ? Math.round((summary.aman / totalSafe) * 100) : 0;
  const menipisPct = totalSafe ? Math.round((summary.menipis / totalSafe) * 100) : 0;
  const habisPct = totalSafe ? Math.round((summary.habis / totalSafe) * 100) : 0;
  const kedaluwarsaPct = totalSafe ? Math.round(((summary.kedaluwarsa || 0) / totalSafe) * 100) : 0;
  const expiredMedicines = attentionMedicines.filter((item) => item.status === 'kedaluwarsa');
  const emptyMedicines = attentionMedicines.filter((item) => item.status === 'habis');
  const lowMedicines = attentionMedicines.filter((item) => item.status === 'menipis');

  const categoryStats = useMemo(() => {
    const counts = new Map();
    for (const item of medicines) {
      const key = item.kategori || 'Lainnya';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [medicines]);

  return (
    <div className="app-shell">
      <AppNavigation />

      <main className="page-container dashboard">
        <section className="page-title-row">
          <div>
            <div className="eyebrow">RINGKASAN PERSEDIAAN</div>
            <h1>Dashboard</h1>
            <p>Pantau kondisi dan ketersediaan stok obat Apotek Puja.</p>
          </div>
          <div className="dashboard-actions">
            <span className="sync-indicator"><i /> {lastUpdated ? `Diperbarui ${lastUpdated.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : 'Sinkronisasi data'}</span>
            <button className="refresh-button" type="button" onClick={() => loadDashboard({ force: true })} disabled={loading}>
              <span aria-hidden="true"><RefreshCw size={14} aria-hidden="true" /></span> {loading ? 'Memuat...' : 'Muat ulang'}
            </button>
          </div>
        </section>

        {error && (
          <div className="dashboard-error" role="alert">
            <strong>Data dashboard tidak dapat dimuat.</strong>
            <span>{error}</span>
            <button type="button" onClick={() => loadDashboard({ force: true })}>Coba lagi</button>
          </div>
        )}

        {loading && !data ? (
          <div className="dashboard-loading" role="status">
            <span className="loading-spinner" /> Memuat data persediaan...
          </div>
        ) : data ? (
          <>
            {predictionMeta?.pesan && (
              <div className="prediction-notice" role="status">
                <Clock size={16} aria-hidden="true" />
                <div>
                  <strong>Info Prediksi Stok:</strong> {predictionMeta.pesan}
                </div>
              </div>
            )}

            <section className={`stats-grid ${summary.kedaluwarsa > 0 ? 'has-five' : ''}`} aria-label="Ringkasan stok obat">
              <StatCard label="TOTAL JENIS OBAT" value={summary.total_obat} note="Jenis obat terdaftar" tone="blue" symbol={<Package size={17} />} />
              <StatCard label="STOK AMAN" value={summary.aman} note="Layak jual & di atas min." tone="green" symbol={<CheckCircle2 size={17} />} />
              <StatCard label="STOK MENIPIS" value={summary.menipis} note="Perlu segera diperhatikan" tone="amber" symbol={<AlertTriangle size={17} />} />
              <StatCard label="STOK HABIS" value={summary.habis} note="Tidak tersedia saat ini" tone="red" symbol={<XCircle size={17} />} />
              {summary.kedaluwarsa > 0 && (
                <Link className="stat-card-link" to="/obat?status=kedaluwarsa">
                  <StatCard label="KEDALUWARSA" value={summary.kedaluwarsa} note="Lihat & tarik dari rak →" tone="expired" symbol={<AlertTriangle size={17} />} />
                </Link>
              )}
            </section>

            <section className="dashboard-grid">

              <article className="panel attention-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Perlu Perhatian</h2>
                    <p>Obat kedaluwarsa, habis, atau menipis</p>
                  </div>
                  <span className="count-pill">{attentionMedicines.length} obat</span>
                </div>
                {attentionMedicines.length ? (
                  <div className="attention-list">
                    {attentionMedicines.slice(0, 5).map((item) => {
                      const minimum = Number(item.stok_minimum) || 0;
                      const current = Number(item.stok_saat_ini) || 0;
                      const isExpired = item.status === 'kedaluwarsa';
                      const ratio = minimum > 0 ? Math.min(100, Math.max(0, current / minimum * 100)) : (current > 0 ? 100 : 0);
                      return (
                        <div className={`attention-item ${item.status === 'habis' || isExpired ? 'is-empty' : ''}`} key={item.id}>
                          <div className="attention-item-head">
                            <div>
                              <strong>{item.nama}</strong>
                              <span>{item.kategori || 'Tanpa kategori'}</span>
                            </div>
                            <StatusBadge
                              status={item.status}
                              hampirKedaluwarsa={item.hampir_kedaluwarsa}
                              sisaHariEd={item.sisa_hari_ed}
                            />
                          </div>
                          {isExpired ? (
                            <div className="attention-expired-meta">
                              Kedaluwarsa sejak{' '}
                              {item.tanggal_ed
                                ? new Date(`${item.tanggal_ed}T00:00:00`).toLocaleDateString('id-ID', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                  })
                                : '—'}
                            </div>
                          ) : (
                            <div className="stock-track"><span style={{ width: `${ratio}%` }} /></div>
                          )}
                          <div className="attention-item-foot">
                            <span>Stok: <b>{formatNumber(current)} {item.satuan || 'unit'}</b> · Min {formatNumber(minimum)}</span>
                            <Link
                              className="attention-restock-link"
                              to={`/stok?obat_id=${item.id}&jenis=${isExpired ? 'kedaluwarsa' : 'masuk'}`}
                            >
                              {isExpired ? 'Catat penarikan' : 'Catat masuk'} <ArrowRight size={12} aria-hidden="true" />
                            </Link>
                          </div>
                          {!isExpired && predictionAvailable && typeof item.prediksi?.perkiraan_sisa_hari === 'number' && (
                            <div className="attention-prediction">
                              <Clock size={12} aria-hidden="true" />
                              <span>Perkiraan habis: <b>± {formatNumber(item.prediksi.perkiraan_sisa_hari)} hari</b></span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span className="empty-icon"><CheckCircle2 size={22} /></span>
                    <strong>Semua stok dalam kondisi aman</strong>
                    <p>Tidak ada obat yang berstatus menipis atau habis.</p>
                  </div>
                )}
                {attentionMedicines.length > 5 && (
                  <p className="list-footnote">Menampilkan 5 dari {attentionMedicines.length} obat yang perlu diperhatikan.</p>
                )}
              </article>

              <article className="panel insight-panel">
                <div className="panel-heading">
                  <div className="insight-title">
                    <span className="insight-icon" aria-hidden="true"><Sparkles size={17} /></span>
                    <div>
                      <h2>Analisis Persediaan</h2>
                      <p>Kondisi stok saat ini</p>
                    </div>
                  </div>
                  <span className={`beta-pill ${analisis?.sumber === 'ai' ? 'is-ai' : 'is-fallback'}`}>
                    {analisis?.sumber === 'ai' ? 'RINGKASAN AI' : 'TEMPLAT CADANGAN'}
                  </span>
                </div>

                <div className="insight-content">
                  <div className="insight-narrative">
                    <h3>
                      {attentionMedicines.length
                        ? `${attentionMedicines.length} jenis obat membutuhkan perhatian`
                        : 'Persediaan terpantau aman'}
                    </h3>
                    <p>
                      {analisis?.teks ||
                        (attentionMedicines.length
                          ? `Terdapat ${formatNumber(summary.menipis)} obat menipis dan ${formatNumber(summary.habis)} obat habis berdasarkan data stok terkini.`
                          : 'Seluruh obat memiliki stok di atas batas minimum berdasarkan data yang tersedia.')}
                    </p>
                  </div>

                  <div className="insight-health">
                    <div className="insight-health-head">
                      <strong>Kondisi Stok Obat</strong>
                      <span className="insight-health-pct">{amanPct}% Aman</span>
                    </div>
                    <div className="insight-health-bar" aria-label="Proporsi status stok obat">
                      {summary.aman > 0 && <span className="seg-aman" style={{ width: `${amanPct}%` }} />}
                      {summary.menipis > 0 && <span className="seg-menipis" style={{ width: `${menipisPct}%` }} />}
                      {summary.habis > 0 && <span className="seg-habis" style={{ width: `${habisPct}%` }} />}
                      {summary.kedaluwarsa > 0 && <span className="seg-kedaluwarsa" style={{ width: `${kedaluwarsaPct}%` }} />}
                    </div>
                    <div className="insight-health-legend">
                      <span><i className="dot-aman" /> Aman <b>{formatNumber(summary.aman)}</b> ({amanPct}%)</span>
                      <span><i className="dot-menipis" /> Menipis <b>{formatNumber(summary.menipis)}</b> ({menipisPct}%)</span>
                      <span><i className="dot-habis" /> Habis <b>{formatNumber(summary.habis)}</b> ({habisPct}%)</span>
                      {summary.kedaluwarsa > 0 && (
                        <span><i className="dot-kedaluwarsa" /> Kedaluwarsa <b>{formatNumber(summary.kedaluwarsa)}</b> ({kedaluwarsaPct}%)</span>
                      )}
                    </div>
                  </div>

                  <div className="insight-actions-box">
                    <div className="insight-actions-head">
                      <strong>Prioritas Pengadaan</strong>
                      <Link className="insight-cta" to="/stok">
                        Catat Stok Masuk <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                    </div>
                    {attentionMedicines.length ? (
                      <div className="insight-chips">
                        {expiredMedicines.slice(0, 4).map((item) => (
                          <Link
                            className="insight-chip is-kedaluwarsa"
                            key={item.id}
                            to={`/stok?obat_id=${item.id}&jenis=kedaluwarsa`}
                          >
                            {item.nama} · Kedaluwarsa
                          </Link>
                        ))}
                        {emptyMedicines.slice(0, 4).map((item) => (
                          <Link
                            className="insight-chip is-habis"
                            key={item.id}
                            to={`/stok?obat_id=${item.id}&jenis=masuk`}
                          >
                            {item.nama} · Habis
                          </Link>
                        ))}
                        {lowMedicines.slice(0, 4).map((item) => (
                          <Link
                            className="insight-chip is-menipis"
                            key={item.id}
                            to={`/stok?obat_id=${item.id}&jenis=masuk`}
                          >
                            {item.nama} · Sisa {formatNumber(item.stok_saat_ini)}
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <p className="insight-all-safe">Tidak ada obat yang perlu segera dipesan ulang saat ini.</p>
                    )}
                  </div>

                  {categoryStats.length > 0 && (
                    <div className="insight-categories">
                      <strong>Sebaran Kategori Obat</strong>
                      <div className="insight-category-grid">
                        {categoryStats.map(([name, count]) => (
                          <div className="insight-category-item" key={name}>
                            <span>{name}</span>
                            <b>{formatNumber(count)}</b>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="insight-disclaimer">
                    <strong>{analisis?.sumber === 'ai' ? 'Sumber ringkasan' : 'Mode cadangan'}</strong>
                    <span>
                      {analisis?.catatan || 'Ringkasan ini dihitung dari stok aktual di database.'}
                    </span>
                  </div>
                </div>
              </article>
            </section>
            
            <section className="panel chart-panel">
              <div className="panel-heading">
                <div>
                    <h2>Visualisasi Stok Terendah</h2>
                    <p>Perbandingan stok saat ini dengan batas minimum untuk 6 obat terendah</p>
                  </div>
                  <span className="count-pill">Top 6</span>
              </div>
              <StockChart medicines={medicines} />
            </section>

            <section className="panel inventory-panel">
              <div className="inventory-heading">
                <div>
                  <h2>Inventaris Obat</h2>
                  <p>Daftar persediaan obat yang tercatat di sistem</p>
                </div>
                <span className="inventory-count">{formatNumber(medicines.length)} jenis obat</span>
              </div>
              <div className="inventory-toolbar">
                <label className="search-box">
                  <span aria-hidden="true"><Search size={15} aria-hidden="true" /></span>
                  <input
                    type="search"
                    placeholder="Cari nama, kategori, atau status obat..."
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    aria-label="Cari obat"
                  />
                  {query && <button type="button" onClick={() => setQuery('')} aria-label="Hapus pencarian"><X size={14} /></button>}
                </label>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>NAMA OBAT</th>
                      <th>KATEGORI</th>
                      <th>STOK SAAT INI</th>
                      <th>STOK MINIMUM</th>
                      <th>PERKIRAAN HABIS</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMedicines.length ? filteredMedicines.map((item) => (
                      <tr key={item.id}>
                        <td className="medicine-name">{item.nama}</td>
                        <td>{item.kategori || '—'}</td>
                        <td><strong className={item.status === 'habis' ? 'stock-zero' : ''}>{formatNumber(item.stok_saat_ini)} {item.satuan || 'unit'}</strong></td>
                        <td>{formatNumber(item.stok_minimum)} {item.satuan || 'unit'}</td>
                        <td><PredictionBadge item={item} predictionAvailable={predictionAvailable} /></td>
                        <td>
                          <StatusBadge
                            status={item.status}
                            hampirKedaluwarsa={item.hampir_kedaluwarsa}
                            sisaHariEd={item.sisa_hari_ed}
                          />
                        </td>
                      </tr>
                    )) : (
                      <tr><td className="table-empty" colSpan="6">{query ? 'Tidak ada obat yang cocok dengan pencarian.' : 'Belum ada data obat.'}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="inventory-footer">
                <span>Menampilkan {formatNumber(filteredMedicines.length)} dari {formatNumber(medicines.length)} jenis obat</span>
                {query && <button type="button" onClick={() => setQuery('')}>Reset pencarian</button>}
              </div>
            </section>
          </>
        ) : !error ? (
          <div className="dashboard-loading">Belum ada data dashboard.</div>
        ) : null}
      </main>
      <footer className="dashboard-footer">
        <span>© {new Date().getFullYear()} Apotek Puja</span>
        <span>SISTEM INFORMASI STOK OBAT</span>
      </footer>
    </div>
  );
}
