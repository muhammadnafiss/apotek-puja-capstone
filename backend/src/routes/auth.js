
import { Router } from 'express';
import { createClient } from '@supabase/supabase-js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

function createFreshAuthClient() {
  return createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== 'string' ||
      !email.trim() ||
      typeof password !== 'string' ||
      !password
    ) {
      return res.status(400).json({
        message: 'Email dan kata sandi wajib diisi.',
      });
    }

    const freshAuth = createFreshAuthClient();
    const { data, error } =
      await freshAuth.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

    if (error || !data?.session) {
      return res.status(401).json({
        message: 'Email atau kata sandi salah.',
      });
    }

    return res.status(200).json({
      token: data.session.access_token,
      user: {
        id: data.user.id,
        email: data.user.email,
      },
    });
  } catch (error) {
    console.error('Login error:', error);

    return res.status(500).json({
      message: 'Terjadi kesalahan saat login.',
    });
  }
});

// GET /api/auth/me
// Memeriksa apakah sesi pegawai masih valid
router.get('/me', requireAuth, (req, res) => {
  return res.status(200).json({
    user: {
      id: req.user.id,
      email: req.user.email,
    },
  });
});

export default router;
