import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { AlertTriangle, Archive, Trash2, X } from 'lucide-react';

export default function DeleteMedicineModal({ medicine, mode = 'archive', onClose, onSuccess }) {
  const isPermanent = mode === 'permanent';
  const currentStock = Number(medicine?.stok_saat_ini) || 0;
  const hasRemainingStock = !isPermanent && currentStock > 0;

  const [confirmedPermanent, setConfirmedPermanent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const cancelBtnRef = useRef(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    cancelBtnRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape' && !submitting) {
        event.preventDefault();
        onClose();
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

  async function handleConfirm() {
    if (hasRemainingStock) return;
    if (isPermanent && !confirmedPermanent) return;

    setError('');
    setSubmitting(true);
    try {
      const endpoint = isPermanent
        ? `/obat/${medicine.id}?permanen=true`
        : `/obat/${medicine.id}`;
      const res = await api(endpoint, { method: 'DELETE' });
      onSuccess(
        res.message ||
          (isPermanent
            ? 'Obat berhasil dihapus permanen.'
            : 'Obat berhasil diarsipkan.'),
      );
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal memproses penghapusan obat.');
    } finally {
      setSubmitting(false);
    }
  }

  const stockRedirectJenis =
    medicine?.status === 'kedaluwarsa' ? 'kedaluwarsa' : 'keluar';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-medicine-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="modal-card modal-card-compact">
        <div className="modal-header">
          <div>
            <h2 id="delete-medicine-title">
              {isPermanent ? 'Hapus Permanen Obat' : 'Arsipkan / Hapus Obat'}
            </h2>
            <p>
              {medicine?.kode_obat || `ID #${medicine?.id}`} · <b>{medicine?.nama}</b>
            </p>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup dialog"
          >
            <X size={18} />
          </button>
        </div>

        <div className="delete-modal-body">
          {hasRemainingStock ? (
            <div className="delete-warning-box is-blocked" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>Stok belum kosong ({new Intl.NumberFormat('id-ID').format(currentStock)} {medicine?.satuan || 'unit'})</strong>
                <p>
                  Obat hanya dapat diarsipkan setelah stoknya bernilai <b>0</b>. Catat{' '}
                  {medicine?.status === 'kedaluwarsa' ? 'Penarikan ED' : 'Stok Keluar'} terlebih
                  dahulu agar catatan persediaan tetap akurat.
                </p>
              </div>
            </div>
          ) : isPermanent ? (
            <>
              <div className="delete-warning-box is-danger" role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <div>
                  <strong>Tindakan ini tidak dapat dibatalkan</strong>
                  <p>
                    Data obat <b>{medicine?.nama}</b> beserta <b>seluruh riwayat transaksinya</b>{' '}
                    akan dihapus total dari database.
                  </p>
                </div>
              </div>
              <label className="delete-confirm-check">
                <input
                  type="checkbox"
                  checked={confirmedPermanent}
                  onChange={(e) => setConfirmedPermanent(e.target.checked)}
                  disabled={submitting}
                />
                <span>
                  Saya mengerti data obat dan seluruh riwayat transaksinya akan dihapus permanen.
                </span>
              </label>
            </>
          ) : (
            <div className="delete-warning-box is-archive">
              <Archive size={18} aria-hidden="true" />
              <div>
                <strong>Obat akan dipindahkan ke Arsip (Soft Delete)</strong>
                <p>
                  <b>{medicine?.nama}</b> akan disembunyikan dari daftar aktif dan form stok, namun{' '}
                  <b>riwayat transaksi tetap tersimpan</b> untuk audit. Dari arsip, obat masih bisa
                  dipulihkan atau dihapus permanen.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="dashboard-error" role="alert">
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button
            ref={cancelBtnRef}
            type="button"
            className="modal-cancel"
            onClick={onClose}
            disabled={submitting}
          >
            Batal
          </button>

          {hasRemainingStock ? (
            <Link
              to={`/stok?obat_id=${medicine.id}&jenis=${stockRedirectJenis}`}
              className="add-medicine-button"
              onClick={onClose}
            >
              Ke Perbarui Stok
            </Link>
          ) : (
            <button
              type="button"
              className={isPermanent ? 'delete-danger-button' : 'delete-archive-button'}
              onClick={handleConfirm}
              disabled={submitting || (isPermanent && !confirmedPermanent)}
            >
              {isPermanent ? <Trash2 size={14} aria-hidden="true" /> : <Archive size={14} aria-hidden="true" />}
              {submitting
                ? 'Memproses...'
                : isPermanent
                  ? 'Hapus Permanen'
                  : 'Ya, Arsipkan Obat'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
