import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pill, Eye, EyeOff, AlertCircle, ShieldCheck, LogIn } from 'lucide-react';
import { api, clearToken, setToken, setUser } from '../api.js';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api('/auth/login', {
        method: 'POST',
        body: { email: email.trim(), password },
      });
      clearToken();
      setToken(data.token);
      setUser(data.user || { email: email.trim() });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Email atau kata sandi salah.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="login-brand">
          <span><Pill size={18} strokeWidth={2.2} aria-hidden="true" /></span>
          <b>Apotek Puja</b>
        </div>

        <div className="login-heading">
          <h1>Masuk</h1>
          <p>Kelola dan pantau stok obat apotek</p>
        </div>

        <label htmlFor="login-email">
          EMAIL
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            placeholder="nama@email.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>

        <label htmlFor="login-password">
          KATA SANDI
          <span className="password-field">
            <input
              id="login-password"
              type={passwordVisible ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Masukkan kata sandi"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button
              type="button"
              aria-label={passwordVisible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              aria-pressed={passwordVisible}
              onClick={() => setPasswordVisible((visible) => !visible)}
            >
              {passwordVisible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </span>
        </label>

        {error && (
          <div className="login-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button className="primary login-submit" type="submit" disabled={loading}>
          <LogIn size={16} aria-hidden="true" />
          <span>{loading ? 'Memproses...' : 'Masuk'}</span>
        </button>

        <div className="secure">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>SISTEM INFORMASI FARMASI AMAN</span>
        </div>
      </form>
    </main>
  );
}