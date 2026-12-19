import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api, getCachedData, getUser, invalidateCache, setCachedData } from "../api.js";
import AppNavigation from "../components/AppNavigation.jsx";
import { downloadCsv } from "../utils/exportCsv.js";
import {
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Download,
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
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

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

  useEffect(() => {
    if (!cancelTarget) return;
    function onKeyDown(event) {
      if (event.key === "Escape" && !cancelling) {
        setCancelTarget(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cancelTarget, cancelling]);

  async function handleConfirmCancel(event) {
    event.preventDefault();
    if (!cancelTarget) return;
    setCancelError("");
    setCancelling(true);
    try {
      const res = await api(`/stok/${cancelTarget.id}/batalkan`, {
        method: "POST",
        body: { alasan: cancelReason.trim() || undefined },
      });
      setSuccessMsg(res.message || "Transaksi berhasil dibatalkan.");
      setCancelTarget(null);
      setCancelReason("");
      invalidateCache(["dashboard", "medicines", "history"]);
      await loadHistory({ force: true });
    } catch (err) {
      setCancelError(err.message || "Gagal membatalkan transaksi.");
    } finally {
      setCancelling(false);
    }
  }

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

        {successMsg && (
          <div className="success-banner" role="status">
            <span className="success-banner-text">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{successMsg}</span>
            </span>
            <button type="button" onClick={() => setSuccessMsg("")} aria-label="Tutup notifikasi">
              <X size={16} />
            </button>
          </div>
        )}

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
            <div className="history-heading-actions">
              <button
                type="button"
                className="export-csv-button"
                disabled={filteredTransactions.length === 0}
                onClick={() => {
                  const currentUser = getUser();
                  downloadCsv(
                    `riwayat-transaksi-apotek-puja-${today()}.csv`,
                    [
                      "Tanggal",
                      "Nama Obat",
                      "Jenis",
                      "Jumlah",
                      "Satuan",
                      "Keterangan",
                      "Petugas",
                      "Status Koreksi",
                    ],
                    filteredTransactions.map((tx) => {
                      const jenisLabel =
                        tx.jenis === "masuk"
                          ? "Stok Masuk"
                          : tx.jenis === "arsip"
                            ? "Diarsipkan"
                            : tx.jenis === "pulihkan"
                              ? "Dipulihkan"
                              : "Stok Keluar";
                      const email =
                        tx.petugas_email ||
                        (currentUser?.id && tx.user_id === currentUser.id
                          ? currentUser.email
                          : null);
                      const petugas = email
                        ? email.split("@")[0]
                        : tx.user_id
                          ? `Petugas #${String(tx.user_id).slice(0, 6)}`
                          : "Sistem";
                      const statusKoreksi = tx.sudah_dibatalkan
                        ? "Dibatalkan"
                        : tx.adalah_pembatalan
                          ? "Koreksi"
                          : "Normal";
                      return [
                        formatDate(tx.tanggal_transaksi),
                        tx.obat?.nama || "Tidak diketahui",
                        jenisLabel,
                        tx.jenis === "arsip" || tx.jenis === "pulihkan"
                          ? 0
                          : Number(tx.jumlah) || 0,
                        tx.obat?.satuan || "",
                        tx.catatan || "",
                        petugas,
                        statusKoreksi,
                      ];
                    }),
                  );
                }}
                title="Unduh riwayat transaksi yang tampil saat ini ke format CSV"
              >
                <Download size={14} aria-hidden="true" />
                <span>Unduh CSV</span>
              </button>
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
                <option value="arsip">Diarsipkan</option>
                <option value="pulihkan">Dipulihkan</option>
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
                  <th>AKSI</th>
                </tr>
              </thead>
              <tbody>
                {loading || loadError || filteredTransactions.length === 0 ? (
                  <tr>
                    <td className="history-empty-cell" colSpan={7}>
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
                    const jenis = transaction.jenis;
                    const isIncoming = jenis === "masuk";
                    const isArchive = jenis === "arsip";
                    const isRestore = jenis === "pulihkan";
                    const isLifecycleEvent = isArchive || isRestore;
                    return (
                      <tr key={transaction.id}>
                        <td className="history-date-cell">{formatDate(transaction.tanggal_transaksi)}</td>
                        <td className="medicine-name">{transaction.obat?.nama || "Tidak diketahui"}</td>
                        <td>
                          <span className={`history-type-badge ${jenis}`}>
                            {isIncoming ? (
                              <ArrowDownLeft size={13} aria-hidden="true" />
                            ) : isArchive ? (
                              <Archive size={13} aria-hidden="true" />
                            ) : isRestore ? (
                              <RotateCcw size={13} aria-hidden="true" />
                            ) : (
                              <ArrowUpRight size={13} aria-hidden="true" />
                            )}
                            {isIncoming
                              ? "Stok Masuk"
                              : isArchive
                                ? "Diarsipkan"
                                : isRestore
                                  ? "Dipulihkan"
                                  : "Stok Keluar"}
                          </span>
                        </td>
                        <td>
                          {isLifecycleEvent ? (
                            <span className="history-qty neutral">—</span>
                          ) : (
                            <span className={`history-qty ${isIncoming ? "masuk" : "keluar"}`}>
                              {isIncoming ? "+" : "−"}
                              {formatNumber(transaction.jumlah)} {transaction.obat?.satuan ?? ""}
                            </span>
                          )}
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
                        <td>
                          {transaction.sudah_dibatalkan ? (
                            <span className="history-action-tag is-cancelled">Dibatalkan</span>
                          ) : transaction.adalah_pembatalan ? (
                            <span className="history-action-tag is-reversal">Koreksi</span>
                          ) : ["masuk", "keluar"].includes(jenis) ? (
                            <button
                              type="button"
                              className="row-delete-button"
                              onClick={() => {
                                setCancelError("");
                                setCancelReason("");
                                setSuccessMsg("");
                                setCancelTarget(transaction);
                              }}
                            >
                              <RotateCcw size={13} aria-hidden="true" />
                              Batalkan
                            </button>
                          ) : (
                            <span className="history-action-muted">—</span>
                          )}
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

      {cancelTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-tx-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && !cancelling) {
              setCancelTarget(null);
            }
          }}
        >
          <form className="modal-card modal-card-compact" onSubmit={handleConfirmCancel}>
            <div className="modal-header">
              <div>
                <h2 id="cancel-tx-title">Batalkan Transaksi</h2>
                <p>
                  {cancelTarget.obat?.nama || "Obat"} ·{" "}
                  <b>
                    {cancelTarget.jenis === "masuk" ? "Stok Masuk +" : "Stok Keluar −"}
                    {formatNumber(cancelTarget.jumlah)} {cancelTarget.obat?.satuan || ""}
                  </b>
                </p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setCancelTarget(null)}
                disabled={cancelling}
                aria-label="Tutup dialog"
              >
                <X size={18} />
              </button>
            </div>

            <div className="delete-modal-body">
              <div className="delete-warning-box is-blocked">
                <AlertTriangle size={18} aria-hidden="true" />
                <div>
                  <strong>Menggunakan Jurnal Koreksi Otomatis</strong>
                  <p>
                    Baris riwayat lama tidak dihapus demi jejak audit. Sistem akan mencatat transaksi{" "}
                    <b>
                      {cancelTarget.jenis === "masuk" ? "Stok Keluar" : "Stok Masuk"} (
                      {formatNumber(cancelTarget.jumlah)} {cancelTarget.obat?.satuan || "unit"})
                    </b>{" "}
                    untuk mengembalikan stok ke jumlah semula.
                  </p>
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="cancel-tx-reason">Alasan Pembatalan (Opsional)</label>
                <input
                  id="cancel-tx-reason"
                  type="text"
                  placeholder="Contoh: Salah input jumlah atau salah pilih obat"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  disabled={cancelling}
                />
              </div>

              {cancelError && (
                <div className="dashboard-error" role="alert">
                  <span>{cancelError}</span>
                </div>
              )}
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="modal-cancel"
                onClick={() => setCancelTarget(null)}
                disabled={cancelling}
              >
                Tutup
              </button>
              <button
                type="submit"
                className="delete-danger-button"
                disabled={cancelling}
              >
                <RotateCcw size={14} aria-hidden="true" />
                {cancelling ? "Membatalkan..." : "Ya, Batalkan Transaksi"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
