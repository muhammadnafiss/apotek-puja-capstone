import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../db.js';
import { ah, requireAuth } from '../middleware/auth.js';

const router = Router();

// POST /api/auth/login  { email, password }
router.post('/login', ah(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) {
    return res.status(400).json({ message: 'Email dan kata sandi wajib diisi.' });
  }
  const { rows } = await query('select id, email, nama, password_hash from users where email = $1', [email]);
  const user = rows[0];
  // Pesan sama untuk email salah / sandi salah (tidak membocorkan akun terdaftar)
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ message: 'Email atau kata sandi salah.' });
  }
  const token = jwt.sign({ sub: String(user.id), email: user.email }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, user: { id: user.id, email: user.email, nama: user.nama } });
}));

// GET /api/auth/me -> cek sesi saat ini
router.get('/me', requireAuth, ah(async (req, res) => {
  const { rows } = await query('select id, email, nama from users where id = $1', [req.user.id]);
  if (!rows[0]) return res.status(401).json({ message: 'Akun tidak ditemukan.' });
  res.json({ user: rows[0] });
}));

export default router;
