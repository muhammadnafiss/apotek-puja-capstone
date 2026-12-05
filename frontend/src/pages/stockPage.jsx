import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, clearToken } from "../api.js";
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
  const [type, setType] = useState("masuk");
  const [medicines, setMedicines] = useState([]);
  const [medicineId, setMedicineId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [transactionDate, setTransactionDate] = useState(today());
  const [expiryDate, setExpiryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    let active = true;
    api("/obat")
      .then((result) => {
        if (!active) return;
        const rows = Array.isArray(result) ? result : [];
        setMedicines(rows);
        if (rows.length) setMedicineId(String(rows[0].id));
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
  }, []);

  const selectedMedicine = useMemo(
    () => medicines.find((item) => String(item.id) === medicineId),
    [medicines, medicineId],
  );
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

      setMedicines((current) =>
        current.map((item) =>
          item.id === selectedMedicine.id
            ? { ...item, stok_saat_ini: result.sisa_stok }
            : item,
        ),
      );
      setQuantity("");
      setExpiryDate("");
      setNotes("");
      setSaveMessage(result.message || "Stok berhasil diperbarui.");
    } catch (error) {
      setSaveError(error.message || "Gagal menyimpan transaksi.");
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    clearToken();
    navigate("/login", { replace: true });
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
            ← Lihat daftar obat
          </Link>
        </section>

        <section className="stock-type-switch" aria-label="Jenis transaksi">
          <button
            type="button"
            className={type === "masuk" ? "active incoming" : ""}
            onClick={() => setType("masuk")}
          >
            <span className="stock-type-icon">↓</span>
            <span>
              <b>Stok Masuk</b>
              <small>Catat obat yang diterima</small>
            </span>
          </button>
          <button
            type="button"
            className={type === "keluar" ? "active outgoing" : ""}
            onClick={() => setType("keluar")}
          >
            <span className="stock-type-icon">↑</span>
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
              <div className="dashboard-error" role="alert">
                <strong>Data obat tidak dapat dimuat.</strong>
                <span>{loadError}</span>
              </div>
            )}
            {loading ? (
              <div className="dashboard-loading">
                <span className="loading-spinner" /> Memuat pilihan obat...
              </div>
            ) : (
              <form className="stock-form" onSubmit={handleSubmit}>
                {saveError && (
                  <p className="field-error" role="alert">
                    {saveError}
                  </p>
                )}
                {saveMessage && <p role="status">{saveMessage}</p>}
                <div className="form-field full-field">
                  <label htmlFor="stock-medicine">
                    Pilih Obat <em>*</em>
                  </label>
                  <select
                    id="stock-medicine"
                    value={medicineId}
                    onChange={(event) => setMedicineId(event.target.value)}
                    required
                  >
                    {medicines.length === 0 && (
                      <option value="">Belum ada obat tersedia</option>
                    )}
                    {medicines.map((item) => (
                      <option key={item.id} value={String(item.id)}>
                        {item.nama} — Stok: {formatNumber(item.stok_saat_ini)}{" "}
                        {item.satuan || "unit"}
                      </option>
                    ))}
                  </select>
                  {selectedMedicine && (
                    <small className="field-hint">
                      Kategori: {selectedMedicine.kategori || "—"} · Stok saat
                      ini:{" "}
                      <b>
                        {formatNumber(stock)}{" "}
                        {selectedMedicine.satuan || "unit"}
                      </b>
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
                    }}
                  >
                    Reset Form
                  </button>
                  <button
                    type="submit"
                    className="stock-submit-button"
                    disabled={!canSubmitPreview || saving}
                  >
                    {saving ? "Menyimpan..." : "Simpan Transaksi"}{" "}
                    <span aria-hidden="true">→</span>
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
                    <span className="preview-medicine-icon">✚</span>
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
              <span className="guidance-icon">ⓘ</span>
              <div>
                <b>Perhatikan sebelum menyimpan</b>
                <ul>
                  <li>Pastikan obat dan jumlah transaksi sudah benar.</li>
                  <li>Stok keluar tidak boleh melebihi stok tersedia.</li>
                  <li>
                    Tanggal kedaluwarsa tidak boleh lebih awal dari tanggal
                    transaksi.
                  </li>
                </ul>
              </div>
            </section>
            <div className="stock-integration-note">
              <b>Integrasi transaksi</b>
              <p>
                Formulir dan validasi tampilan sudah disiapkan. Proses
                penyimpanan transaksi akan dihubungkan setelah kontrak endpoint
                backend dikonfirmasi.
              </p>
            </div>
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
