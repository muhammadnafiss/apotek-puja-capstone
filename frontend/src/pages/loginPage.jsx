import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setToken } from '../api.js';

const ASSET = '/assets/';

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
      setToken(data.token);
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
          <span><img src={`${ASSET}4953e.svg`} width="17" height="17" alt="" /></span>
          <b>Apotek Puja</b>
        </div>

        <div className="login-heading">
          <h1>Masuk</h1>
          <p>Kelola stok obat apotek</p>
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
              <img src={`${ASSET}dd1fd.svg`} width="17" height="17" alt="" />
            </button>
          </span>
        </label>

        {error && (
          <div className="login-error" role="alert">
            <img src={`${ASSET}d53b7.svg`} width="15" height="15" alt="" />
            <span>{error}</span>
          </div>
        )}

        <button className="primary login-submit" type="submit" disabled={loading}>
          {loading ? 'Memproses...' : 'Masuk'}
        </button>

        <div className="secure">
          <img src={`${ASSET}f02fb.svg`} width="12" height="12" alt="" />
          SISTEM INFORMASI FARMASI AMAN
        </div>
      </form>
    </main>
  );
}
