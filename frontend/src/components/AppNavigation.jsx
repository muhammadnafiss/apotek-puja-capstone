import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Pill,
  ArrowLeftRight,
  History,
  Archive,
  User,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { api, clearToken, getToken, getUser, setUser } from '../api.js';

function formatAccountLabel(user) {
  if (!user?.email) return 'Pegawai Apotek';
  const [namePart] = user.email.split('@');
  return namePart ? namePart.replace(/[._-]+/g, ' ') : user.email;
}

const items = [
  { to: '/', label: 'Dashboard', short: 'Dashboard', Icon: LayoutDashboard },
  { to: '/obat', label: 'Daftar Obat', short: 'Obat', Icon: Pill },
  { to: '/stok', label: 'Perbarui Stok', short: 'Stok', Icon: ArrowLeftRight },
  { to: '/riwayat', label: 'Riwayat Transaksi', short: 'Riwayat', Icon: History },
  { to: '/arsip', label: 'Arsip Obat', short: 'Arsip', Icon: Archive },
];

export default function AppNavigation() {
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem('apotek-puja-sidebar-collapsed') === 'true';
  });
  const [currentUser, setCurrentUser] = useState(() => getUser());
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    if (!getToken()) return;
    let active = true;
    api('/auth/me')
      .then((res) => {
        if (!active || !res?.user) return;
        setUser(res.user);
        setCurrentUser(res.user);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!confirmLogout) return;
    function onKeyDown(event) {
      if (event.key === 'Escape') setConfirmLogout(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmLogout]);

  function toggleSidebar() {
    setCollapsed((current) => {
      const next = !current;
      localStorage.setItem('apotek-puja-sidebar-collapsed', String(next));
      return next;
    });
  }

  const location = useLocation();
  const navigate = useNavigate();
  const activePath = location.pathname;

  function handleConfirmLogout() {
    clearToken();
    setConfirmLogout(false);
    navigate('/login', { replace: true });
  }

  return (
    <>
      <header className="topbar">
        <Link className="topbar-brand" to="/" aria-label="Apotek Puja - Dashboard">
          Apotek Puja
        </Link>
        <div className="topbar-account">
          <div className="account-identity" title={currentUser?.email || 'Akun pegawai aktif'}>
            <span className="account-avatar" aria-hidden="true">
              <User size={15} />
            </span>
            <span className="account-meta">
              <strong className="account-name">{formatAccountLabel(currentUser)}</strong>
              {currentUser?.email && <small className="account-email">{currentUser.email}</small>}
            </span>
          </div>
          <button
            className="logout-button"
            type="button"
            onClick={() => setConfirmLogout(true)}
          >
            <LogOut size={14} aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <aside className={`app-sidebar ${collapsed ? 'is-collapsed' : ''}`} aria-label="Navigasi utama">
        <div className="sidebar-heading">
          <span className="sidebar-caption">MENU UTAMA</span>
          <button
            className="sidebar-toggle"
            type="button"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Perluas navigasi' : 'Ciutkan navigasi'}
            title={collapsed ? 'Perluas navigasi' : 'Ciutkan navigasi'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>
        <nav className="sidebar-links">
          {items.map(({ to, label, Icon }) => {
            const active = activePath === to;
            return (
              <Link
                key={to}
                to={to}
                className={`sidebar-link ${active ? 'active' : ''}`}
                aria-current={active ? 'page' : undefined}
                title={collapsed ? label : undefined}
              >
                <span className="sidebar-icon" aria-hidden="true">
                  <Icon size={18} strokeWidth={2} />
                </span>
                <span className="sidebar-label">{label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <nav className="mobile-bottom-nav" aria-label="Navigasi utama mobile">
        {items.map(({ to, short, Icon }) => {
          const active = activePath === to;
          return (
            <Link
              key={to}
              to={to}
              className={`mobile-nav-link ${active ? 'active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <span className="mobile-nav-icon" aria-hidden="true">
                <Icon size={19} strokeWidth={2} />
              </span>
              <span>{short}</span>
            </Link>
          );
        })}
      </nav>

      {confirmLogout && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setConfirmLogout(false);
          }}
        >
          <div className="modal-card modal-card-compact">
            <div className="modal-header">
              <div>
                <h2 id="logout-confirm-title">Keluar dari Aplikasi?</h2>
                <p>
                  {currentUser?.email
                    ? `Anda sedang masuk sebagai ${currentUser.email}. Pastikan transaksi yang sedang diisi sudah disimpan.`
                    : 'Pastikan transaksi yang sedang diisi sudah disimpan sebelum keluar.'}
                </p>
              </div>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="stock-cancel-button"
                onClick={() => setConfirmLogout(false)}
                autoFocus
              >
                Batal
              </button>
              <button
                type="button"
                className="logout-confirm-button"
                onClick={handleConfirmLogout}
              >
                <LogOut size={14} aria-hidden="true" />
                <span>Ya, Keluar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}