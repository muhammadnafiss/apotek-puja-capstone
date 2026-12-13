import { authClient } from '../supabase.js';

const TOKEN_CACHE_TTL_MS = 60 * 1000; // 60 detik
const MAX_CACHE_ENTRIES = 100;
const tokenCache = new Map();

function getJwtExpiryMs(token) {
  try {
    const [, payloadB64] = token.split('.');
    if (!payloadB64) return null;
    const json = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const payload = JSON.parse(json);
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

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

    const now = Date.now();
    const cached = tokenCache.get(token);
    if (cached && now < cached.expiresAt) {
      req.user = cached.user;
      return next();
    }
    if (cached) tokenCache.delete(token);

    const { data, error } = await authClient.auth.getUser(token);

    if (error || !data?.user) {
      return res.status(401).json({
        message: 'Sesi tidak valid atau sudah berakhir. Silakan login ulang.',
      });
    }

    const jwtExpMs = getJwtExpiryMs(token);
    const cacheUntil = jwtExpMs
      ? Math.min(now + TOKEN_CACHE_TTL_MS, jwtExpMs - 5000)
      : now + TOKEN_CACHE_TTL_MS;

    if (cacheUntil > now) {
      if (tokenCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = tokenCache.keys().next().value;
        tokenCache.delete(oldestKey);
      }
      tokenCache.set(token, { user: data.user, expiresAt: cacheUntil });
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
