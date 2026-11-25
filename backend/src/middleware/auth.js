
import { authClient } from '../supabase.js';

// Menolak request tanpa token login yang valid
export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';

    const token = header.startsWith('Bearer ')
      ? header.slice(7)
      : null;

    if (!token) {
      return res.status(401).json({
        message: 'Silakan login terlebih dahulu.',
      });
    }

    const { data, error } = await authClient.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({
        message: 'Sesi tidak valid atau sudah berakhir. Silakan login ulang.',
      });
    }

    req.user = data.user;

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);

    return res.status(500).json({
      message: 'Terjadi kesalahan saat memvalidasi sesi.',
    });
  }
}
