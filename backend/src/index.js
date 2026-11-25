import express from 'express';
import cors from 'cors';
import { requireAuth } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import obatRoutes from './routes/obat.js';
import stokRoutes from './routes/stok.js';
import dashboardRoutes from './routes/dashboard.js';
import app from './app.js';

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json());

app.get('/', (_req, res) => res.json({ message: 'API Apotek Puja aktif' }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);                 // publik
app.use('/api/obat', requireAuth, obatRoutes);    // wajib login
app.use('/api/stok', requireAuth, stokRoutes);
app.use('/api/dashboard', requireAuth, dashboardRoutes);

const corsOptions = {
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

const port = process.env.PORT || 4000;
if (!process.env.VERCEL) {
  app.listen(port, () => console.log(`Backend berjalan di http://localhost:${port}`));
}

export default app;