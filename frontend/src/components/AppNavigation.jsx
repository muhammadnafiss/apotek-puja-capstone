import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { clearToken } from '../api.js';

const items = [
  { to: '/', label: 'Dashboard', icon: '▤', short: 'Dashboard' },
  { to: '/obat', label: 'Daftar Obat', icon: '▣', short: 'Daftar Obat' },
  { to: '/stok', label: 'Perbarui Stok', icon: '↔', short: 'Perbarui Stok' },
  { to: '/riwayat', label: 'Riwayat Transaksi', icon: '◷', short: 'Riwayat' },
];

export default function AppNavigation() {
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem('apotek-puja-sidebar-collapsed') === 'true';
  });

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

  function handleLogout() {
    clearToken();
    navigate('/login', { replace: true });
  }

  return (
    <>
      <header className="topbar">
        <Link className="topbar-brand" to="/" aria-label="Apotek Puja - Dashboard">Apotek Puja</Link>
        <div className="topbar-account">
          <button className="logout-button" type="button" onClick={handleLogout}>Keluar</button>
          <span className="account-avatar" aria-label="Akun pengguna" title="Akun pengguna">♙</span>
        </div>
      </header>

      <aside className={`app-sidebar ${collapsed ? 'is-collapsed' : ''}`} aria-label="Navigasi utama">
        <div className="sidebar-heading">
          <span className="sidebar-caption">MENU UTAMA</span>
          <button className="sidebar-toggle" type="button" onClick={toggleSidebar} aria-label={collapsed ? 'Perluas navigasi' : 'Ciutkan navigasi'} title={collapsed ? 'Perluas navigasi' : 'Ciutkan navigasi'}>
            {collapsed ? '›' : '‹'}
          </button>
        </div>
        <nav className="sidebar-links">
          {items.map((item) => {
            const active = activePath === item.to;
            return (
              <Link key={item.to} to={item.to} className={`sidebar-link ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} title={collapsed ? item.label : undefined}>
                <span className="sidebar-icon" aria-hidden="true">{item.icon}</span>
                <span className="sidebar-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      <nav className="mobile-bottom-nav" aria-label="Navigasi utama mobile">
        {items.slice(0, 3).map((item) => {
          const active = activePath === item.to;
          return (
            <Link key={item.to} to={item.to} className={`mobile-nav-link ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
              <span className="mobile-nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.short}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
