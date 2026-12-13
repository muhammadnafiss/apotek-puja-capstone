import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Info,
  Pill,
  Search,
  X,
} from "lucide-react";
import { api, getCachedData, invalidateCache, setCachedData } from "../api.js";
import AppNavigation from "../components/AppNavigation.jsx";

function today() {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function formatNumber(value) {
  return new Intl.NumberFormat("id-ID").format(Number(value) || 0);
}

export default function StockPage() {
  const [searchParams] = useSearchParams();
  const initialJenis = searchParams.get("jenis") === "keluar" ? "keluar" : "masuk";
  const initialObatId = searchParams.get("obat_id") || "";

  const cachedMedicines = getCachedData("medicines")?.medicines ?? null;
  const initialMatched = initialObatId && cachedMedicines
    ? cachedMedicines.find((item) => String(item.id) === String(initialObatId))
    : null;

  const [type, setType] = useState(initialJenis);
  const [medicines, setMedicines] = useState(cachedMedicines ?? []);
  const [medicineId, setMedicineId] = useState(initialMatched ? String(initialMatched.id) : initialObatId);
  const [medicineQuery, setMedicineQuery] = useState(initialMatched ? initialMatched.nama : "");
  const [comboOpen, setComboOpen] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [transactionDate, setTransactionDate] = useState(today());
  const [expiryDate, setExpiryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(!cachedMedicines);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const comboRef = useRef(null);

  useEffect(() => {
    const cached = getCachedData("medicines");
    if (cached?.medicines) {
      setMedicines(cached.medicines);
      if (initialObatId) {
        const matched = cached.medicines.find((item) => String(item.id) === String(initialObatId));
        if (matched) {
          setMedicineId(String(matched.id));
          setMedicineQuery(matched.nama);
        } else {
          setMedicineId("");
        }
      }
      setLoading(false);
      return undefined;
    }

    let active = true;
    api("/obat")
      .then((result) => {
        if (!active) return;
        const rows = Array.isArray(result) ? result : [];
        setMedicines(rows);
        setCachedData("medicines", { medicines: rows, lastUpdated: new Date() });
        if (initialObatId) {
          const matched = rows.find((item) => String(item.id) === String(initialObatId));
          if (matched) {
            setMedicineId(String(matched.id));
            setMedicineQuery(matched.nama);
          } else {
            setMedicineId("");
          }
        }
      })
      .catch((error) => {
        if (active) setLoadError(error.message || "Gagal memuat daftar obat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialObatId]);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (comboRef.current && !comboRef.current.contains(event.target)) {
        setComboOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const selectedMedicine = useMemo(
    () => medicines.find((item) => String(item.id) === medicineId),
    [medicines, medicineId],
  );

  const filteredMedicines = useMemo(() => {
    const keyword = medicineQuery.trim().toLowerCase();
    if (!keyword || (selectedMedicine && keyword === selectedMedicine.nama.toLowerCase())) {
      return medicines;
    }
    return medicines.filter((item) =>
      [item.nama, item.kode_obat, item.kategori, item.satuan]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(keyword)),
    );
  }, [medicines, medicineQuery, selectedMedicine]);

  const quantityNumber = Number(quantity);
  const quantityValid = Number.isInteger(quantityNumber) && quantityNumber > 0;
  const stock = Number(selectedMedicine?.stok_saat_ini) || 0;
  const outgoingExceedsStock =
    type === "keluar" && quantityValid && quantityNumber > stock;
  const expiryInvalid =
    type === "masuk" && expiryDate && expiryDate < transactionDate;
  const canSubmitPreview = Boolean(
    selectedMedicine &&
      quantityValid &&
      !outgoingExceedsStock &&
      !expiryInvalid &&
      transactionDate,
  );

  function selectMedicine(item) {
    setMedicineId(String(item.id));
    setMedicineQuery(item.nama);
    setComboOpen(false);
    setSaveError("");
  }

  function clearMedicineSelection() {
    setMedicineId("");
    setMedicineQuery("");
    setComboOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving || !canSubmitPreview) return;

    setSaving(true);
    setSaveError("");
    setSaveMessage("");

    try {
      const result = await api("/stok", {
        method: "POST",
        body: {
          obat_id: selectedMedicine.id,
          jenis: type,
          jumlah: quantityNumber,
          tanggal_transaksi: transactionDate,
          tanggal_expired: type === "masuk" ? expiryDate || null : null,
          catatan: notes.trim() || null,
        },
      });

      setMedicines((current) => {
        const updated = current.map((item) =>
          item.id === selectedMedicine.id
            ? { ...item, stok_saat_ini: result.sisa_stok }
            : item,
        );
        setCachedData("medicines", { medicines: updated, lastUpdated: new Date() });
        return updated;
      });
      invalidateCache(["dashboard", "history"]);
      setQuantity("");
      setExpiryDate("");
      setNotes("");
      setSaveMessage(
        result.message ||
          `Stok ${selectedMedicine.nama} berhasil diperbarui (sisa ${formatNumber(result.sisa_stok)} ${selectedMedicine.satuan || "unit"}).`,
      );
    } catch (error) {
      setSaveError(error.message || "Gagal menyimpan transaksi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="app-shell">
      <AppNavigation />

      <main className="page-container stock-page">
        <section className="page-title-row stock-title-row">
          <div>
            <div className="eyebrow">PENCATATAN PERSEDIAAN</div>
            <h1>Perbarui Stok</h1>
            <p>
              Catat setiap perubahan persediaan obat agar jumlah stok tetap
              akurat.
            </p>
          </div>
          <Link className="stock-back-link" to="/obat">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Lihat daftar obat</span>
          </Link>
        </section>

        <section className="stock-type-switch" aria-label="Jenis transaksi">
          <button
            type="button"
            className={type === "masuk" ? "active incoming" : ""}
            aria-pressed={type === "masuk"}
            onClick={() => setType("masuk")}
          >
            <span className="stock-type-icon" aria-hidden="true">
              <ArrowDownLeft size={20} />
            </span>
            <span>
              <b>Stok Masuk</b>
              <small>Catat obat yang diterima</small>
            </span>
          </button>
          <button
            type="button"
            className={type === "keluar" ? "active outgoing" : ""}
            aria-pressed={type === "keluar"}
            onClick={() => setType("keluar")}
          >
            <span className="stock-type-icon" aria-hidden="true">
              <ArrowUpRight size={20} />
            </span>
            <span>
              <b>Stok Keluar</b>
              <small>Catat obat yang digunakan atau terjual</small>
            </span>
          </button>
        </section>

        <div className="stock-layout">
          <section className="panel stock-form-panel">
            <div className="stock-form-heading">
              <div>
                <h2>
                  {type === "masuk"
                    ? "Formulir Stok Masuk"
                    : "Formulir Stok Keluar"}
                </h2>
                <p>Lengkapi informasi transaksi di bawah ini.</p>
              </div>
              <span className={`transaction-chip ${type}`}>
                {type === "masuk" ? "PENAMBAHAN" : "PENGURANGAN"}
              </span>
            </div>

            {loadError && (
              <div className="dashboard-error stock-banner-inset" role="alert">
                <strong>Data obat tidak dapat dimuat.</strong>
                <span>{loadError}</span>
              </div>
            )}
            {loading ? (
              <div className="dashboard-loading" role="status">
                <span className="loading-spinner" /> Memuat pilihan obat...
              </div>
            ) : (
              <form className="stock-form" onSubmit={handleSubmit}>
                {saveError && (
                  <div className="dashboard-error full-field" role="alert">
                    <strong>Transaksi gagal disimpan.</strong>
                    <span>{saveError}</span>
                  </div>
                )}
                {saveMessage && (
                  <div className="success-banner full-field" role="status">
                    <span className="success-banner-text">
                      <CheckCircle2 size={16} aria-hidden="true" />
                      <span>{saveMessage}</span>
                    </span>
                    <div className="success-banner-actions">
                      <Link className="success-banner-link" to="/riwayat">
                        Lihat di Riwayat <ArrowRight size={13} aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setSaveMessage("")}
                        aria-label="Tutup notifikasi"
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="form-field full-field" ref={comboRef}>
                  <label htmlFor="stock-medicine-search">
                    Pilih Obat <em>*</em>
                  </label>
                  <div className="medicine-combobox">
                    <div className="medicine-combobox-input-wrap">
                      <span className="combobox-search-icon" aria-hidden="true">
                        <Search size={15} />
                      </span>
                      <input
                        id="stock-medicine-search"
                        type="text"
                        role="combobox"
                        aria-expanded={comboOpen}
                        aria-controls="stock-medicine-listbox"
                        aria-autocomplete="list"
                        placeholder={
                          medicines.length === 0
                            ? "Belum ada obat tersedia"
                            : "Ketik nama atau kode obat..."
                        }
                        value={medicineQuery}
                        disabled={medicines.length === 0}
                        onFocus={() => setComboOpen(true)}
                        onChange={(event) => {
                          setMedicineQuery(event.target.value);
                          setMedicineId("");
                          setComboOpen(true);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            setComboOpen(false);
                          } else if (
                            event.key === "Enter" &&
                            comboOpen &&
                            filteredMedicines.length === 1
                          ) {
                            event.preventDefault();
                            selectMedicine(filteredMedicines[0]);
                          }
                        }}
                      />
                      {(medicineQuery || medicineId) && (
                        <button
                          type="button"
                          className="combobox-clear"
                          onClick={clearMedicineSelection}
                          aria-label="Hapus pilihan obat"
                        >
                          <X size={15} aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {comboOpen && medicines.length > 0 && (
                      <ul
                        id="stock-medicine-listbox"
                        className="medicine-combobox-list"
                        role="listbox"
                        aria-label="Daftar pilihan obat"
                      >
                        {filteredMedicines.length ? (
                          filteredMedicines.map((item) => {
                            const isSelected = String(item.id) === medicineId;
                            return (
                              <li
                                key={item.id}
                                role="option"
                                aria-selected={isSelected}
                              >
                                <button
                                  type="button"
                                  className={`combobox-option ${isSelected ? "is-selected" : ""}`}
                                  onClick={() => selectMedicine(item)}
                                >
                                  <span className="combobox-option-main">
                                    <strong>{item.nama}</strong>
                                    <small>
                                      {item.kode_obat || `ID #${item.id}`} · {item.kategori || "Tanpa kategori"}
                                    </small>
                                  </span>
                                  <span
                                    className={`combobox-option-stock ${item.status === "habis" ? "is-empty" : ""}`}
                                  >
                                    Stok: {formatNumber(item.stok_saat_ini)}{" "}
                                    {item.satuan || "unit"}
                                  </span>
                                </button>
                              </li>
                            );
                          })
                        ) : (
                          <li className="combobox-empty">
                            Tidak ada obat yang cocok dengan &ldquo;{medicineQuery}&rdquo;.
                          </li>
                        )}
                      </ul>
                    )}
                  </div>

                  {selectedMedicine ? (
                    <small className="field-hint">
                      Kategori: {selectedMedicine.kategori || "—"} · Stok saat
                      ini:{" "}
                      <b>
                        {formatNumber(stock)}{" "}
                        {selectedMedicine.satuan || "unit"}
                      </b>
                    </small>
                  ) : (
                    <small className="field-hint">
                      Cari dan pilih obat dari daftar sebelum mengisi jumlah transaksi.
                    </small>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="stock-quantity">
                    Jumlah {type === "masuk" ? "Masuk" : "Keluar"} <em>*</em>
                  </label>
                  <div className="quantity-input-wrap">
                    <input
                      id="stock-quantity"
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      placeholder="Masukkan jumlah"
                      value={quantity}
                      onChange={(event) => setQuantity(event.target.value)}
                      required
                    />
                    <span>{selectedMedicine?.satuan || "unit"}</span>
                  </div>
                  {quantity && !quantityValid && (
                    <small className="field-error">
                      Jumlah harus berupa bilangan bulat lebih dari 0.
                    </small>
                  )}
                  {outgoingExceedsStock && (
                    <small className="field-error">
                      Jumlah keluar melebihi stok tersedia (
                      {formatNumber(stock)} {selectedMedicine?.satuan || "unit"}
                      ).
                    </small>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="stock-date">
                    Tanggal Transaksi <em>*</em>
                  </label>
                  <input
                    id="stock-date"
                    type="date"
                    max={today()}
                    value={transactionDate}
                    onChange={(event) => setTransactionDate(event.target.value)}
                    required
                  />
                </div>

                {type === "masuk" && (
                  <div className="form-field full-field">
                    <label htmlFor="stock-expiry">Tanggal Kedaluwarsa</label>
                    <input
                      id="stock-expiry"
                      type="date"
                      min={transactionDate || undefined}
                      value={expiryDate}
                      onChange={(event) => setExpiryDate(event.target.value)}
                    />
                    {expiryInvalid && (
                      <small className="field-error">
                        Tanggal kedaluwarsa tidak boleh sebelum tanggal
                        transaksi.
                      </small>
                    )}
                    <small className="field-hint">
                      Opsional. Isi jika informasi kedaluwarsa tersedia untuk
                      stok yang diterima.
                    </small>
                  </div>
                )}

                <div className="form-field full-field">
                  <label htmlFor="stock-notes">Keterangan</label>
                  <textarea
                    id="stock-notes"
                    rows="3"
                    placeholder={
                      type === "masuk"
                        ? "Contoh: Pembelian atau penerimaan stok..."
                        : "Contoh: Penggunaan atau penjualan stok..."
                    }
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                  />
                  <small className="field-hint">
                    Tambahkan catatan singkat jika diperlukan.
                  </small>
                </div>

                <div className="stock-form-actions">
                  <button
                    type="button"
                    className="stock-cancel-button"
                    onClick={() => {
                      setQuantity("");
                      setExpiryDate("");
                      setNotes("");
                      setTransactionDate(today());
                      setSaveError("");
                    }}
                  >
                    Reset Form
                  </button>
                  <button
                    type="submit"
                    className="stock-submit-button"
                    disabled={!canSubmitPreview || saving}
                  >
                    <span>{saving ? "Menyimpan..." : "Simpan Transaksi"}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </form>
            )}
          </section>

          <aside className="stock-side-column">
            <section className="panel stock-preview-panel">
              <div className="panel-heading">
                <div>
                  <h2>Ringkasan Perubahan</h2>
                  <p>Pratinjau jumlah stok setelah transaksi</p>
                </div>
              </div>
              {selectedMedicine ? (
                <>
                  <div className="preview-medicine">
                    <span className="preview-medicine-icon" aria-hidden="true">
                      <Pill size={18} />
                    </span>
                    <div>
                      <b>{selectedMedicine.nama}</b>
                      <small>
                        {selectedMedicine.kategori || "Tanpa kategori"}
                      </small>
                    </div>
                  </div>
                  <div className="preview-row">
                    <span>Stok saat ini</span>
                    <b>
                      {formatNumber(stock)} {selectedMedicine.satuan || "unit"}
                    </b>
                  </div>
                  <div className="preview-row">
                    <span>
                      {type === "masuk" ? "Penambahan" : "Pengurangan"}
                    </span>
                    <b
                      className={
                        type === "masuk"
                          ? "preview-positive"
                          : "preview-negative"
                      }
                    >
                      {quantityValid
                        ? `${type === "masuk" ? "+" : "−"}${formatNumber(quantityNumber)}`
                        : "—"}{" "}
                      {selectedMedicine.satuan || "unit"}
                    </b>
                  </div>
                  <div className="preview-total">
                    <span>Perkiraan stok akhir</span>
                    <strong>
                      {quantityValid && !outgoingExceedsStock
                        ? formatNumber(
                            type === "masuk"
                              ? stock + quantityNumber
                              : stock - quantityNumber,
                          )
                        : formatNumber(stock)}{" "}
                      <small>{selectedMedicine.satuan || "unit"}</small>
                    </strong>
                  </div>
                </>
              ) : (
                <p className="preview-empty">
                  Pilih obat untuk melihat ringkasan perubahan stok.
                </p>
              )}
            </section>

            <section className="stock-guidance-card">
              <div className="info-card-head">
                <span className="guidance-icon" aria-hidden="true">
                  <Info size={16} />
                </span>
                <b>Perhatikan sebelum menyimpan</b>
              </div>
              <ul>
                <li>Pastikan obat dan jumlah transaksi sudah benar.</li>
                <li>Stok keluar tidak boleh melebihi stok tersedia.</li>
                <li>
                  Tanggal kedaluwarsa tidak boleh lebih awal dari tanggal
                  transaksi.
                </li>
              </ul>
            </section>
          </aside>
        </div>
      </main>
      <footer className="dashboard-footer">
        <span>Sistem Informasi Stok Obat Apotek Puja</span>
        <span>DATA PERSEDIAAN TERINTEGRASI</span>
      </footer>
    </div>
  );
}
