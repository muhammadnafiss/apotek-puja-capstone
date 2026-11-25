import { useEffect, useState } from 'react';
import { api, clearToken } from '../api.js';

// Placeholder: nanti diganti kartu ringkasan, grafik (Recharts), pencarian, dan formulir stok.
export default function dashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/dashboard').then(setData).catch((e) => setError(e.message));
  }, []);

  return (
    <div style={{ padding: 16 }}>
      <button onClick={() => { clearToken(); window.location.href = '/login'; }}>Keluar</button>
      <h1>Dashboard Stok</h1>
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      {!data && !error && <p>Memuat...</p>}
      {data && (
        <>
          <p>Total: {data.ringkasan.total_obat} | Aman: {data.ringkasan.aman} |
             Menipis: {data.ringkasan.menipis} | Habis: {data.ringkasan.habis}</p>
          <ul>
            {data.obat.map((o) => (
              <li key={o.id}>{o.nama} - {o.stok_saat_ini} {o.satuan} ({o.status})</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
