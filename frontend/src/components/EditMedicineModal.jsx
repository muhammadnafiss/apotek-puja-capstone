import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { X } from 'lucide-react';

const KATEGORI_BAKU = [
  'Tablet/Kapsul/Kaplet',
  'Sirup/Cair',
  'Injeksi',
  'Salep/Krim',
  'Obat Tetes',
  'Alkes/Lainnya',
];

const SATUAN_BAKU = ['Tablet', 'Kaplet', 'Kapsul', 'Botol', 'Vial', 'Ampul', 'Strip', 'Box'];

export default function EditMedicineModal({ medicine, onClose, onSuccess }) {
  const [nama, setNama] = useState(medicine?.nama || '');
  const [kategori, setKategori] = useState(
    KATEGORI_BAKU.includes(medicine?.kategori) ? medicine.kategori : KATEGORI_BAKU[0],
  );
  const [satuan, setSatuan] = useState(
    SATUAN_BAKU.includes(medicine?.satuan) ? medicine.satuan : SATUAN_BAKU[0],
  );
  const [stokMinimum, setStokMinimum] = useState(String(medicine?.stok_minimum ?? 10));
  const [tanggalEd, setTanggalEd] = useState(
    medicine?.tanggal_ed ? String(medicine.tanggal_ed).slice(0, 10) : '',
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef(null);
  const firstInputRef = useRef(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    firstInputRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !submitting) {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, [onClose, submitting]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api(`/obat/${medicine.id}`, {
        method: 'PUT',
        body: {
          nama: nama.trim(),
          kategori,
          satuan,
          stok_minimum: Number(stokMinimum),
          tanggal_ed: tanggalEd,
        },
      });
      onSuccess(res.message || 'Data obat berhasil diperbarui.', res.obat);
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal memperbarui data obat.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-medicine-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="modal-card" ref={dialogRef}>
        <div className="modal-header">
          <div>
            <h2 id="edit-medicine-title">Edit Data Obat</h2>
            <p>
              {medicine?.kode_obat || `ID #${medicine?.id}`} · Stok saat ini:{' '}
              <b>
                {new Intl.NumberFormat('id-ID').format(Number(medicine?.stok_saat_ini) || 0)}{' '}
                {medicine?.satuan || 'unit'}
              </b>
            </p>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-field full-field">
            <label htmlFor="edit-nama">Nama Obat <em>*</em></label>
            <input
              ref={firstInputRef}
              id="edit-nama"
              type="text"
              placeholder="Contoh: Paracetamol 500 mg"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="edit-kategori">Kategori <em>*</em></label>
            <select
              id="edit-kategori"
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
            >
              {KATEGORI_BAKU.map((kat) => (
                <option key={kat} value={kat}>{kat}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="edit-satuan">Satuan <em>*</em></label>
            <select
              id="edit-satuan"
              value={satuan}
              onChange={(e) => setSatuan(e.target.value)}
            >
              {SATUAN_BAKU.map((sat) => (
                <option key={sat} value={sat}>{sat}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="edit-stok-min">Stok Minimum <em>*</em></label>
            <input
              id="edit-stok-min"
              type="number"
              min="0"
              step="1"
              value={stokMinimum}
              onChange={(e) => setStokMinimum(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="edit-ed">Tanggal Kedaluwarsa (ED) <em>*</em></label>
            <input
              id="edit-ed"
              type="date"
              value={tanggalEd}
              onChange={(e) => setTanggalEd(e.target.value)}
              required
            />
          </div>

          <small className="field-hint full-field">
            Perubahan jumlah stok tetap dilakukan melalui menu <b>Perbarui Stok</b> agar tercatat di riwayat transaksi.
          </small>

          {error && (
            <div className="dashboard-error full-field" role="alert">
              <span>{error}</span>
            </div>
          )}

          <div className="modal-actions full-field">
            <button
              type="button"
              className="stock-cancel-button"
              onClick={onClose}
              disabled={submitting}
            >
              Batal
            </button>
            <button type="submit" className="add-medicine-button" disabled={submitting}>
              {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
