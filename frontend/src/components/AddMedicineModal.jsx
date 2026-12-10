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

export default function AddMedicineModal({ onClose, onSuccess }) {
  const [nama, setNama] = useState('');
  const [kategori, setKategori] = useState(KATEGORI_BAKU[0]);
  const [satuan, setSatuan] = useState(SATUAN_BAKU[0]);
  const [stokAwal, setStokAwal] = useState('0');
  const [stokMinimum, setStokMinimum] = useState('10');
  const [tanggalEd, setTanggalEd] = useState('');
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
      const res = await api('/obat', {
        method: 'POST',
        body: {
          nama: nama.trim(),
          kategori,
          satuan,
          stok_awal: Number(stokAwal),
          stok_minimum: Number(stokMinimum),
          tanggal_ed: tanggalEd,
        },
      });
      onSuccess(res.message || 'Obat berhasil ditambahkan.');
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal menambahkan obat.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-medicine-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="modal-card" ref={dialogRef}>
        <div className="modal-header">
          <div>
            <h2 id="add-medicine-title">Tambah Obat Baru</h2>
            <p>Kode obat (OBT-xxx) dibuat otomatis oleh sistem.</p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} disabled={submitting} aria-label="Tutup">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="form-field full-field">
            <label htmlFor="new-nama">Nama Obat <em>*</em></label>
            <input
              ref={firstInputRef}
              id="new-nama"
              type="text"
              placeholder="Contoh: Paracetamol 500 mg"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="new-kategori">Kategori <em>*</em></label>
            <select id="new-kategori" value={kategori} onChange={(e) => setKategori(e.target.value)}>
              {KATEGORI_BAKU.map((kat) => (
                <option key={kat} value={kat}>{kat}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="new-satuan">Satuan <em>*</em></label>
            <select id="new-satuan" value={satuan} onChange={(e) => setSatuan(e.target.value)}>
              {SATUAN_BAKU.map((sat) => (
                <option key={sat} value={sat}>{sat}</option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="new-stok-awal">Stok Awal <em>*</em></label>
            <input
              id="new-stok-awal"
              type="number"
              min="0"
              step="1"
              value={stokAwal}
              onChange={(e) => setStokAwal(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="new-stok-min">Stok Minimum <em>*</em></label>
            <input
              id="new-stok-min"
              type="number"
              min="0"
              step="1"
              value={stokMinimum}
              onChange={(e) => setStokMinimum(e.target.value)}
              required
            />
          </div>

          <div className="form-field full-field">
            <label htmlFor="new-ed">Tanggal Kedaluwarsa (ED) <em>*</em></label>
            <input
              id="new-ed"
              type="date"
              value={tanggalEd}
              onChange={(e) => setTanggalEd(e.target.value)}
              required
            />
          </div>

          {error && <div className="dashboard-error full-field" role="alert"><span>{error}</span></div>}

          <div className="modal-actions full-field">
            <button type="button" className="stock-cancel-button" onClick={onClose} disabled={submitting}>
              Batal
            </button>
            <button type="submit" className="add-medicine-button" disabled={submitting}>
              {submitting ? 'Menyimpan...' : 'Simpan Obat'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}