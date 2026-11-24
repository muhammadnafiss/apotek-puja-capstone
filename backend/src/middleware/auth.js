import jwt from 'jsonwebtoken';

// Menolak request tanpa token login yang valid
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: 'Silakan login terlebih dahulu.' });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: Number(payload.sub), email: payload.email };
    next();
  } catch {
    return res.status(401).json({ message: 'Sesi tidak valid atau sudah berakhir. Silakan login ulang.' });
  }
}

// Membungkus handler async agar error masuk ke error handler Express
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
