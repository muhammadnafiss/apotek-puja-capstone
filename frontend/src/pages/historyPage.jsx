import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, getCachedData, getUser, setCachedData } from "../api.js";
import AppNavigation from "../components/AppNavigation.jsx";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ClipboardList,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from "lucide-react";

function today() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

function formatDate(value) {
  return value ? value.split("-").reverse().join("/") : "—";
}

function formatNumber(value) {
  return new Intl.NumberFormat("id-ID").format(value);
}

export default function HistoryPage() {
  const [type, setType] = useState("semua");
  const [query, setQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const hasFilters = useMemo(
    () => Boolean(query || type !== "semua" || startDate || endDate),
    [query, type, startDate, endDate],
  );

  function resetFilters() {
    setType("semua");
    setQuery("");
    setStartDate("");
    setEndDate("");
  }
  const initialCache = getCachedData("history");
  const [transactions, setTransactions] = useState(initialCache?.transactions ?? []);
  const [loading, setLoading] = useState(!initialCache);
  const [loadError, setLoadError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(initialCache?.lastUpdated ?? null);

  const loadHistory = useCallback(async ({ force = false } = {}) => {
    if (!force && getCachedData("history")) return;
    setLoading(true);
    setLoadError("");
    try {
      const rows = [];
      let page = 1;

      while (true) {
        const { transaksi, total } = await api(`/stok?halaman=${page}`);
        rows.push(...transaksi);
        if (!transaksi.length || rows.length >= total) break;
        page += 1;
      }

      const now = new Date();
      setTransactions(rows);
      setLastUpdated(now);
      setCachedData("history", { transactions: rows, lastUpdated: now });
    } catch (error) {
      setLoadError(error.message || "Gagal memuat riwayat transaksi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filteredTransactions = useMemo(() => {
    const keyword = query.trim().toLowerCase();

    return transactions.filter((item) => {
      const searchableText =
        `${item.obat?.nama ?? ""} ${item.catatan ?? ""}`.toLowerCase();

      return (
        searchableText.includes(keyword) &&
        (type === "semua" || item.jenis === type) &&
        (!startDate || item.tanggal_transaksi >= startDate) &&
        (!endDate || item.tanggal_transaksi <= endDate)
      );
    });
  }, [transactions, query, type, startDate, endDate]);
  return (
    <div className="app-shell">
      <AppNavigation />

      <main className="page-container history-page">
        <section className="page-title-row history-title-row">
          <div>
            <div className="eyebrow">AUDIT PERGERAKAN PERSEDIAAN</div>
            <h1>Riwayat Transaksi</h1>
            <p>
              Pantau catatan stok masuk dan stok keluar yang dilakukan di Apotek
              Puja.
            </p>
          </div>
          <div className="history-title-actions">
            <span className="sync-indicator">
              <i />
              {lastUpdated
                ? `Diperbarui ${lastUpdated.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`
                : "Sinkronisasi data"}
            </span>
            <button
              className="refresh-button"
              type="button"
              onClick={() => loadHistory({ force: true })}
              disabled={loading}
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>{loading ? "Memuat..." : "Muat ulang"}</span>
            </button>
            <Link className="add-medicine-button history-add-link" to="/stok">
              <Plus size={15} aria-hidden="true" />
              <span>Catat Transaksi</span>
            </Link>
          </div>
        </section>

        <section
          className="history-summary"
          aria-label="Ringkasan riwayat transaksi"
        >
          <div className="history-summary-icon" aria-hidden="true">
            <ClipboardList size={22} />
          </div>
          <div>
            <strong>Riwayat persediaan</strong>
            <p>
              Gunakan pencarian dan filter untuk menelusuri transaksi
              berdasarkan obat, jenis, atau tanggal.
            </p>
          </div>
          <span className="history-status-pill">CATATAN TRANSAKSI</span>
        </section>

        <section className="panel history-panel">
          <div className="history-panel-heading">
            <div>
              <h2>Semua Transaksi</h2>
              <p>Daftar aktivitas perubahan stok obat</p>
            </div>
            <button
              className="history-reset-button"
              type="button"
              onClick={resetFilters}
              disabled={!hasFilters}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset filter</span>
            </button>
          </div>

          <div className="history-filters">
            <label className="search-box history-search">
              <span aria-hidden="true">
                <Search size={15} />
              </span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari nama obat atau keterangan..."
                aria-label="Cari nama obat atau keterangan"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Hapus pencarian"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </label>
            <label className="history-filter-field">
              <span>Jenis transaksi</span>
              <select
                value={type}
                onChange={(event) => setType(event.target.value)}
              >
                <option value="semua">Semua jenis</option>
                <option value="masuk">Stok masuk</option>
                <option value="keluar">Stok keluar</option>
              </select>
            </label>
            <label className="history-filter-field">
              <span>Dari tanggal</span>
              <input
                type="date"
                value={startDate}
                max={endDate || today()}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </label>
            <label className="history-filter-field">
              <span>Sampai tanggal</span>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                max={today()}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </label>
          </div>

          <div className="history-table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>TANGGAL</th>
                  <th>NAMA OBAT</th>
                  <th>JENIS</th>
                  <th>JUMLAH</th>
                  <th>KETERANGAN</th>
                  <th>PETUGAS</th>
                </tr>
              </thead>
              <tbody>
                {loading || loadError || filteredTransactions.length === 0 ? (
                  <tr>
                    <td className="history-empty-cell" colSpan={6}>
                      {loading ? (
                        <p role="status">Memuat riwayat transaksi...</p>
                      ) : loadError ? (
                        <p role="alert">{loadError}</p>
                      ) : (
                        <p>
                          {hasFilters
                            ? "Tidak ada transaksi yang cocok dengan filter."
                            : "Belum ada transaksi stok."}
                        </p>
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((transaction) => {
                    const isIncoming = transaction.jenis === "masuk";
                    return (
                      <tr key={transaction.id}>
                        <td className="history-date-cell">{formatDate(transaction.tanggal_transaksi)}</td>
                        <td className="medicine-name">{transaction.obat?.nama || "Tidak diketahui"}</td>
                        <td>
                          <span className={`history-type-badge ${isIncoming ? "masuk" : "keluar"}`}>
                            {isIncoming ? (
                              <ArrowDownLeft size={13} aria-hidden="true" />
                            ) : (
                              <ArrowUpRight size={13} aria-hidden="true" />
                            )}
                            {isIncoming ? "Stok Masuk" : "Stok Keluar"}
                          </span>
                        </td>
                        <td>
                          <span className={`history-qty ${isIncoming ? "masuk" : "keluar"}`}>
                            {isIncoming ? "+" : "−"}
                            {formatNumber(transaction.jumlah)} {transaction.obat?.satuan ?? ""}
                          </span>
                        </td>
                        <td>{transaction.catatan || "—"}</td>
                        <td title={transaction.petugas_email || transaction.user_id || ""}>
                          {(() => {
                            const currentUser = getUser();
                            const email =
                              transaction.petugas_email ||
                              (currentUser?.id && transaction.user_id === currentUser.id
                                ? currentUser.email
                                : null);
                            if (email) {
                              const [name] = email.split("@");
                              return currentUser?.id && transaction.user_id === currentUser.id
                                ? `${name} (Anda)`
                                : name;
                            }
                            if (!transaction.user_id) return "Sistem";
                            return `Petugas #${String(transaction.user_id).slice(0, 6)}`;
                          })()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="history-table-footer">
            {!loading && !loadError && (
              <span>
                {filteredTransactions.length} dari {transactions.length}{" "}
                transaksi
              </span>
            )}
          </div>
        </section>
      </main>
      <footer className="dashboard-footer">
        <span>Sistem Informasi Stok Obat Apotek Puja</span>
        <span>DATA PERSEDIAAN TERINTEGRASI</span>
      </footer>
    </div>
  );
}
