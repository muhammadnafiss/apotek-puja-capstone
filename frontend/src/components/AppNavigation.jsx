import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Pill,
  ArrowLeftRight,
  History,
  User,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { clearToken } from '../api.js';

const items = [
  { to: '/', label: 'Dashboard', short: 'Dashboard', Icon: LayoutDashboard },
  { to: '/obat', label: 'Daftar Obat', short: 'Obat', Icon: Pill },
  { to: '/stok', label: 'Perbarui Stok', short: 'Stok', Icon: ArrowLeftRight },
  { to: '/riwayat', label: 'Riwayat Transaksi', short: 'Riwayat', Icon: History },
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
        <Link className="topbar-brand" to="/" aria-label="Apotek Puja - Dashboard">
          Apotek Puja
        </Link>
        <div className="topbar-account">
          <button className="logout-button" type="button" onClick={handleLogout}>
            <LogOut size={14} aria-hidden="true" />
            <span>Keluar</span>
          </button>
          <span className="account-avatar" aria-label="Akun pengguna" title="Akun pengguna">
            <User size={16} aria-hidden="true" />
          </span>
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
    </>
  );
}