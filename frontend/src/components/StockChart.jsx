import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

export default function StockChart({ medicines = [] }) {
  // Ambil 6 obat dengan stok paling sedikit, urutkan dari terendah
  const chartData = [...medicines]
    .sort((a, b) => (Number(a.stok_saat_ini) || 0) - (Number(b.stok_saat_ini) || 0))
    .slice(0, 6)
    .map((item) => ({
      nama: item.nama.length > 14 ? `${item.nama.slice(0, 14)}…` : item.nama,
      namaLengkap: item.nama,
      stok: Number(item.stok_saat_ini) || 0,
      minimum: Number(item.stok_minimum) || 0,
    }));

  if (!chartData.length) {
    return (
      <div className="empty-state">
        <strong>Belum ada data untuk ditampilkan pada grafik.</strong>
      </div>
    );
  }

  return (
    <div style={{ width: '100%', height: 280 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e9efec" />
          <XAxis
            dataKey="nama"
            interval={0}
            tickMargin={6}
            tick={{ fontSize: 11, fill: '#5b6b64' }}
          />
          <YAxis tick={{ fontSize: 11, fill: '#5b6b64' }} />
          <Tooltip
            labelFormatter={(_label, payload) => payload?.[0]?.payload?.namaLengkap || _label}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="stok" name="Stok Saat Ini" fill="#0d7a68" radius={[6, 6, 0, 0]} />
          <Bar dataKey="minimum" name="Stok Minimum" fill="#e59a3c" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}