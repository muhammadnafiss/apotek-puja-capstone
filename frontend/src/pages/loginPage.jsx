import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setToken } from '../api.js';

export default function loginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api('/auth/login', { method: 'POST', body: { email, password } });
      setToken(data.token);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 360, margin: '80px auto', padding: 16 }}>
      <h1>Apotek Puja</h1>
      <p>Masuk untuk mengelola stok obat</p>
      <input type="email" placeholder="Email" value={email}
             onChange={(e) => setEmail(e.target.value)} required style={{ width: '100%', marginBottom: 8 }} />
      <input type="password" placeholder="Kata sandi" value={password}
             onChange={(e) => setPassword(e.target.value)} required style={{ width: '100%', marginBottom: 8 }} />
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
      <button type="submit" disabled={loading}>{loading ? 'Memuat...' : 'Masuk'}</button>
    </form>
  );
}
