import { useEffect, useState } from 'react';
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

function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Number(value) || 0);
}

export default function StockChart({ medicines = [] }) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 640px)').matches : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(max-width: 640px)');
    const handleChange = (event) => setIsMobile(event.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Ambil 6 obat dengan stok paling sedikit, urutkan dari terendah
  const chartData = [...medicines]
    .sort((a, b) => (Number(a.stok_saat_ini) || 0) - (Number(b.stok_saat_ini) || 0))
    .slice(0, 6)
    .map((item) => {
      const maxLen = isMobile ? 15 : 22;
      return {
        nama: item.nama.length > maxLen ? `${item.nama.slice(0, maxLen)}…` : item.nama,
        namaLengkap: item.nama,
        satuan: item.satuan || 'unit',
        stok: Number(item.stok_saat_ini) || 0,
        minimum: Number(item.stok_minimum) || 0,
      };
    });

  if (!chartData.length) {
    return (
      <div className="empty-state">
        <strong>Belum ada data untuk ditampilkan pada grafik.</strong>
      </div>
    );
  }

  const tooltipFormatter = (value, name, props) => [
    `${formatNumber(value)} ${props?.payload?.satuan || 'unit'}`,
    name,
  ];

  return (
    <div
      className="stock-chart-wrap"
      role="img"
      aria-label="Grafik perbandingan stok saat ini dengan stok minimum untuk 6 obat dengan stok terendah"
      style={{ width: '100%', height: isMobile ? 320 : 340 }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 8, right: isMobile ? 16 : 28, left: 4, bottom: 8 }}
          barGap={4}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#e4ece8" horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 12, fill: '#4f5f59' }}
          />
          <YAxis
            type="category"
            dataKey="nama"
            width={isMobile ? 114 : 165}
            interval={0}
            tick={{ fontSize: isMobile ? 12 : 12.5, fill: '#26352f' }}
          />
          <Tooltip
            formatter={tooltipFormatter}
            labelFormatter={(_label, payload) => payload?.[0]?.payload?.namaLengkap || _label}
          />
          <Legend wrapperStyle={{ fontSize: 12.5, paddingTop: 8 }} />
          <Bar
            dataKey="stok"
            name="Stok Saat Ini"
            fill="#0d7a68"
            radius={[0, 6, 6, 0]}
            barSize={isMobile ? 12 : 15}
          />
          <Bar
            dataKey="minimum"
            name="Stok Minimum"
            fill="#e59a3c"
            radius={[0, 6, 6, 0]}
            barSize={isMobile ? 12 : 15}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
