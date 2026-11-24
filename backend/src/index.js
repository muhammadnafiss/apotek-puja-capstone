import express from 'express';
import cors from 'cors';
import { requireAuth } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import obatRoutes from './routes/obat.js';
import stokRoutes from './routes/stok.js';
import dashboardRoutes from './routes/dashboard.js';

for (const k of ['DATABASE_URL', 'JWT_SECRET']) {
  if (!process.env[k]) {
    console.error(`Variabel ${k} belum diisi. Salin .env.example menjadi .env lalu isi nilainya.`);
    process.exit(1);
  }
}

export const app = express();
app.use(cors({ origin: (process.env.FRONTEND_URL || 'http://localhost:5173').split(',') }));
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);                       // login publik, /me butuh token
app.use('/api/obat', requireAuth, obatRoutes);          // wajib login
app.use('/api/stok', requireAuth, stokRoutes);
app.use('/api/dashboard', requireAuth, dashboardRoutes);

app.use('/api', (_req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
});

if (process.env.NODE_ENV !== 'test') {
  const port = process.env.PORT || 4000;
  app.listen(port, () => console.log(`Backend berjalan di http://localhost:${port}`));
}
