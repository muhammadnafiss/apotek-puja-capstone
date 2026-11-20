import { db } from '../supabase.js';

// Menolak request tanpa token login yang valid
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: 'Silakan login terlebih dahulu.' });
  }
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) {
    return res.status(401).json({ message: 'Sesi tidak valid atau sudah berakhir. Silakan login ulang.' });
  }
  req.user = data.user;
  next();
}
