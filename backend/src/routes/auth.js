import { Router } from 'express';
import { authClient } from '../supabase.js';

const router = Router();

// POST /api/auth/login  { email, password }
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ message: 'Email dan kata sandi wajib diisi.' });
  }
  const { data, error } = await authClient.auth.signInWithPassword({ email, password });
  if (error) {
    return res.status(401).json({ message: 'Email atau kata sandi salah.' });
  }
  res.json({
    token: data.session.access_token,
    user: { id: data.user.id, email: data.user.email },
  });
});

export default router;
