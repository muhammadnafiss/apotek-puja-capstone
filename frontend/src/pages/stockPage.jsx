import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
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

function isMedicineExpired(item, todayStr = today()) {
  const stok = Number(item?.stok_saat_ini) || 0;
  if (stok <= 0 || !item?.tanggal_ed) return false;
  return String(item.tanggal_ed).slice(0, 10) < todayStr;
}

export default function StockPage() {
  const [searchParams] = useSearchParams();
  const rawJenis = searchParams.get("jenis");
  const initialJenis =
    rawJenis === "keluar" || rawJenis === "kedaluwarsa" ? rawJenis : "masuk";
  const initialObatId = searchParams.get("obat_id") || "";

  const cachedMedicines = getCachedData("medicines")?.medicines ?? null;
  const initialMatched =
    initialObatId && cachedMedicines
      ? cachedMedicines.find((item) => String(item.id) === String(initialObatId))
      : null;

  const [type, setType] = useState(initialJenis);
  const [medicines, setMedicines] = useState(cachedMedicines ?? []);
  const [medicineId, setMedicineId] = useState(
    initialMatched ? String(initialMatched.id) : initialObatId,
  );
  const [medicineQuery, setMedicineQuery] = useState(
    initialMatched ? initialMatched.nama : "",
  );
  const [comboOpen, setComboOpen] = useState(false);
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const [quantity, setQuantity] = useState(() =>
    initialJenis === "kedaluwarsa" && initialMatched
      ? String(Number(initialMatched.stok_saat_ini) || "")
      : "",
  );
  const [transactionDate, setTransactionDate] = useState(today());
  const [expiryDate, setExpiryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(!cachedMedicines);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const comboRef = useRef(null);
  const typeMenuRef = useRef(null);

  useEffect(() => {
    const cached = getCachedData("medicines");
    if (cached?.medicines) {
      setMedicines(cached.medicines);
      if (initialObatId) {
        const matched = cached.medicines.find(
          (item) => String(item.id) === String(initialObatId),
        );
        if (matched) {
          setMedicineId(String(matched.id));
          setMedicineQuery(matched.nama);
          if (initialJenis === "kedaluwarsa") {
            setQuantity(String(Number(matched.stok_saat_ini) || ""));
          }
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
          const matched = rows.find(
            (item) => String(item.id) === String(initialObatId),
          );
          if (matched) {
            setMedicineId(String(matched.id));
            setMedicineQuery(matched.nama);
            if (initialJenis === "kedaluwarsa") {
              setQuantity(String(Number(matched.stok_saat_ini) || ""));
            }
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
  }, [initialObatId, initialJenis]);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (comboRef.current && !comboRef.current.contains(event.target)) {
        setComboOpen(false);
      }
      if (typeMenuRef.current && !typeMenuRef.current.contains(event.target)) {
        setTypeMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const todayStr = today();
  const isOutgoingMode = type === "keluar" || type === "kedaluwarsa";

  const expiredMedicines = useMemo(
    () => medicines.filter((item) => isMedicineExpired(item, todayStr)),
    [medicines, todayStr],
  );

  const selectableMedicines = useMemo(() => {
    if (type === "kedaluwarsa") return expiredMedicines;
    if (type === "keluar") {
      return medicines.filter((item) => !isMedicineExpired(item, todayStr));
    }
    return medicines;
  }, [medicines, expiredMedicines, type, todayStr]);

  const selectedMedicine = useMemo(
    () => selectableMedicines.find((item) => String(item.id) === medicineId),
    [selectableMedicines, medicineId],
  );

  const filteredMedicines = useMemo(() => {
    const keyword = medicineQuery.trim().toLowerCase();
    if (
      !keyword ||
      (selectedMedicine && keyword === selectedMedicine.nama.toLowerCase())
    ) {
      return selectableMedicines;
    }
    return selectableMedicines.filter((item) =>
      [item.nama, item.kode_obat, item.kategori, item.satuan]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(keyword)),
    );
  }, [selectableMedicines, medicineQuery, selectedMedicine]);

  const quantityNumber = Number(quantity);
  const quantityValid = Number.isInteger(quantityNumber) && quantityNumber > 0;
  const stock = Number(selectedMedicine?.stok_saat_ini) || 0;
  const outgoingExceedsStock =
    isOutgoingMode && quantityValid && quantityNumber > stock;
  const expiryInvalid =
    type === "masuk" && expiryDate && expiryDate < transactionDate;
  const canSubmitPreview = Boolean(
    selectedMedicine &&
      quantityValid &&
      !outgoingExceedsStock &&
      !expiryInvalid &&
      transactionDate,
  );

  function switchType(nextType) {
    setType(nextType);
    setSaveError("");
    setSaveMessage("");
    setComboOpen(false);

    // Kosongkan pilihan bila obat yang terpilih tidak cocok dengan mode baru
    const currentItem = medicines.find((item) => String(item.id) === medicineId);
    const expired = currentItem ? isMedicineExpired(currentItem, todayStr) : false;
    if (
      (nextType === "kedaluwarsa" && !expired) ||
      (nextType === "keluar" && expired)
    ) {
      setMedicineId("");
      setMedicineQuery("");
      setQuantity("");
    } else if (nextType === "kedaluwarsa" && currentItem && expired) {
      setQuantity(String(Number(currentItem.stok_saat_ini) || ""));
    }
  }

  function selectMedicine(item) {
    setMedicineId(String(item.id));
    setMedicineQuery(item.nama);
    if (type === "kedaluwarsa") {
      setQuantity(String(Number(item.stok_saat_ini) || ""));
    }
    setComboOpen(false);
    setSaveError("");
  }

  function clearMedicineSelection() {
    setMedicineId("");
    setMedicineQuery("");
    if (type === "kedaluwarsa") setQuantity("");
    setComboOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (saving || !canSubmitPreview) return;

    setSaving(true);
    setSaveError("");
    setSaveMessage("");

    const apiJenis = type === "masuk" ? "masuk" : "keluar";
    const finalNotes =
      type === "kedaluwarsa"
        ? notes.trim() || "Penarikan / pemusnahan obat kedaluwarsa"
        : notes.trim() || null;

    try {
      const result = await api("/stok", {
        method: "POST",
        body: {
          obat_id: selectedMedicine.id,
          jenis: apiJenis,
          jumlah: quantityNumber,
          tanggal_transaksi: transactionDate,
          tanggal_expired: type === "masuk" ? expiryDate || null : null,
          catatan: finalNotes,
        },
      });

      setMedicines((current) => {
        const updated = current.map((item) =>
          item.id === selectedMedicine.id
            ? {
                ...item,
                stok_saat_ini: result.sisa_stok,
                ...(type === "masuk" && expiryDate
                  ? { tanggal_ed: expiryDate }
                  : {}),
              }
            : item,
        );
        setCachedData("medicines", {
          medicines: updated,
          lastUpdated: new Date(),
        });
        return updated;
      });
      invalidateCache(["dashboard", "history"]);

      if (type === "kedaluwarsa" && Number(result.sisa_stok) <= 0) {
        setMedicineId("");
        setMedicineQuery("");
      }
      setQuantity("");
      setExpiryDate("");
      setNotes("");
      setSaveMessage(
        type === "kedaluwarsa"
          ? `Penarikan obat kedaluwarsa ${selectedMedicine.nama} berhasil dicatat (sisa ${formatNumber(result.sisa_stok)} ${selectedMedicine.satuan || "unit"}).`
          : result.message ||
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

        <div className="stock-layout">
          <section className="panel stock-form-panel">
            <div className="stock-form-heading">
              <div>
                <h2>
                  {type === "masuk"
                    ? "Formulir Stok Masuk"
                    : type === "kedaluwarsa"
                      ? "Kelola Obat Kedaluwarsa"
                      : "Formulir Stok Keluar"}
                </h2>
                <p>
                  {type === "kedaluwarsa"
                    ? "Pilih obat yang sudah lewat tanggal kedaluwarsa untuk ditarik dari rak."
                    : "Lengkapi informasi transaksi di bawah ini."}
                </p>
              </div>
              <span className={`transaction-chip ${type}`}>
                {type === "masuk"
                  ? "PENAMBAHAN"
                  : type === "kedaluwarsa"
                    ? "PENARIKAN ED"
                    : "PENGURANGAN"}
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
                        Lihat di Riwayat{" "}
                        <ArrowRight size={13} aria-hidden="true" />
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

                <div className="form-field full-field" ref={typeMenuRef}>
                  <label htmlFor="stock-transaction-type">
                    Jenis Transaksi <em>*</em>
                  </label>
                  <div className="stock-type-dropdown">
                    <button
                      id="stock-transaction-type"
                      type="button"
                      className={`stock-type-trigger is-${type} ${typeMenuOpen ? "is-open" : ""}`}
                      aria-haspopup="listbox"
                      aria-expanded={typeMenuOpen}
                      onClick={() => setTypeMenuOpen((open) => !open)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") setTypeMenuOpen(false);
                      }}
                    >
                      <span className={`stock-type-badge is-${type}`} aria-hidden="true">
                        {type === "masuk" ? (
                          <ArrowDownLeft size={16} />
                        ) : type === "kedaluwarsa" ? (
                          <AlertTriangle size={16} />
                        ) : (
                          <ArrowUpRight size={16} />
                        )}
                      </span>
                      <span className="stock-type-copy">
                        <strong className="stock-type-title-row">
                          {type === "masuk"
                            ? "Stok Masuk"
                            : type === "kedaluwarsa"
                              ? "Obat Kedaluwarsa"
                              : "Stok Keluar"}
                          {type === "kedaluwarsa" && expiredMedicines.length > 0 && (
                            <span className="expired-count-pill">
                              {expiredMedicines.length}
                            </span>
                          )}
                        </strong>
                        <small>
                          {type === "masuk"
                            ? "Catat obat yang diterima dari distributor"
                            : type === "kedaluwarsa"
                              ? "Tarik & musnahkan obat lewat tanggal ED"
                              : "Catat obat yang digunakan atau terjual"}
                        </small>
                      </span>
                      <span className="stock-type-chevron" aria-hidden="true">
                        <ChevronDown size={17} />
                      </span>
                    </button>

                    {typeMenuOpen && (
                      <div
                        className="stock-type-menu"
                        role="listbox"
                        aria-label="Pilih jenis transaksi"
                      >
                        {[
                          {
                            value: "masuk",
                            title: "Stok Masuk",
                            desc: "Catat obat yang diterima dari distributor",
                            icon: <ArrowDownLeft size={16} />,
                          },
                          {
                            value: "keluar",
                            title: "Stok Keluar",
                            desc: "Catat obat yang digunakan atau terjual",
                            icon: <ArrowUpRight size={16} />,
                          },
                          {
                            value: "kedaluwarsa",
                            title: "Obat Kedaluwarsa",
                            desc: "Tarik & musnahkan obat lewat tanggal ED",
                            icon: <AlertTriangle size={16} />,
                            count: expiredMedicines.length,
                          },
                        ].map((opt) => {
                          const selected = type === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              className={`stock-type-option is-${opt.value} ${selected ? "is-selected" : ""}`}
                              onClick={() => {
                                switchType(opt.value);
                                setTypeMenuOpen(false);
                              }}
                            >
                              <span
                                className={`stock-type-badge is-${opt.value}`}
                                aria-hidden="true"
                              >
                                {opt.icon}
                              </span>
                              <span className="stock-type-copy">
                                <strong className="stock-type-title-row">
                                  {opt.title}
                                  {opt.count > 0 && (
                                    <span className="expired-count-pill">
                                      {opt.count}
                                    </span>
                                  )}
                                </strong>
                                <small>{opt.desc}</small>
                              </span>
                              {selected && (
                                <span className="stock-type-check" aria-hidden="true">
                                  <Check size={16} />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="form-field full-field" ref={comboRef}>
                  <label htmlFor="stock-medicine-search">
                    {type === "kedaluwarsa"
                      ? "Pilih Obat Kedaluwarsa"
                      : "Pilih Obat"}{" "}
                    <em>*</em>
                  </label>
                  <div className="medicine-combobox">
                    <div className="medicine-combobox-input-wrap">
                      <span
                        className="combobox-search-icon"
                        aria-hidden="true"
                      >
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
                          selectableMedicines.length === 0
                            ? type === "kedaluwarsa"
                              ? "Tidak ada obat kedaluwarsa saat ini"
                              : "Belum ada obat tersedia"
                            : type === "kedaluwarsa"
                              ? "Pilih obat yang sudah kedaluwarsa..."
                              : "Ketik nama atau kode obat..."
                        }
                        value={medicineQuery}
                        disabled={selectableMedicines.length === 0}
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

                    {comboOpen && selectableMedicines.length > 0 && (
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
                                      {item.kode_obat || `ID #${item.id}`} ·{" "}
                                      {type === "kedaluwarsa" && item.tanggal_ed
                                        ? `ED: ${item.tanggal_ed}`
                                        : item.kategori || "Tanpa kategori"}
                                    </small>
                                  </span>
                                  <span
                                    className={`combobox-option-stock ${item.status === "habis" || type === "kedaluwarsa" ? "is-empty" : ""}`}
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
                            Tidak ada obat yang cocok dengan &ldquo;
                            {medicineQuery}&rdquo;.
                          </li>
                        )}
                      </ul>
                    )}
                  </div>

                  {selectedMedicine ? (
                    <small className="field-hint">
                      {type === "kedaluwarsa" && selectedMedicine.tanggal_ed
                        ? `ED: ${selectedMedicine.tanggal_ed} · `
                        : ""}
                      Kategori: {selectedMedicine.kategori || "—"} · Stok saat
                      ini:{" "}
                      <b>
                        {formatNumber(stock)}{" "}
                        {selectedMedicine.satuan || "unit"}
                      </b>
                    </small>
                  ) : (
                    <small className="field-hint">
                      {type === "kedaluwarsa"
                        ? selectableMedicines.length === 0
                          ? "Semua stok obat yang tersedia belum melewati tanggal kedaluwarsa."
                          : "Hanya obat yang sudah melewati tanggal kedaluwarsa yang tampil di sini."
                        : "Cari dan pilih obat dari daftar sebelum mengisi jumlah transaksi."}
                    </small>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="stock-quantity">
                    {type === "masuk"
                      ? "Jumlah Masuk"
                      : type === "kedaluwarsa"
                        ? "Jumlah Ditarik"
                        : "Jumlah Keluar"}{" "}
                    <em>*</em>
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
                      Jumlah melebihi stok tersedia ({formatNumber(stock)}{" "}
                      {selectedMedicine?.satuan || "unit"}).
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
                        : type === "kedaluwarsa"
                          ? "Default: Penarikan / pemusnahan obat kedaluwarsa"
                          : "Contoh: Penggunaan atau penjualan stok..."
                    }
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                  />
                  <small className="field-hint">
                    {type === "kedaluwarsa"
                      ? "Jika dikosongkan, otomatis tercatat sebagai Penarikan / pemusnahan obat kedaluwarsa."
                      : "Tambahkan catatan singkat jika diperlukan."}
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
                    className={`stock-submit-button ${type === "kedaluwarsa" ? "is-expired-submit" : ""}`}
                    disabled={!canSubmitPreview || saving}
                  >
                    <span>
                      {saving
                        ? "Menyimpan..."
                        : type === "kedaluwarsa"
                          ? "Simpan Penarikan ED"
                          : "Simpan Transaksi"}
                    </span>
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
                      {type === "masuk"
                        ? "Penambahan"
                        : type === "kedaluwarsa"
                          ? "Penarikan ED"
                          : "Pengurangan"}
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
                  {type === "kedaluwarsa"
                    ? "Pilih obat kedaluwarsa untuk melihat ringkasan penarikan."
                    : "Pilih obat untuk melihat ringkasan perubahan stok."}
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
                  Obat yang sudah kedaluwarsa ditarik melalui menu{" "}
                  <b>Obat Kedaluwarsa</b> agar tercatat di riwayat.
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
