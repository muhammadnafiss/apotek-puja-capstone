
import { Routes, Route, Navigate } from 'react-router-dom';
import { getToken } from './api.js';
import LoginPage from './pages/loginPage.jsx';
import DashboardPage from './pages/dashboardPage.jsx';

// Halaman dashboard tidak bisa dibuka tanpa login
function ProtectedRoute({ children }) {
  return getToken() ? children : <Navigate to="/login" replace />;
}

// Pengguna yang sudah login tidak perlu membuka halaman login
function GuestRoute({ children }) {
  return getToken() ? <Navigate to="/" replace /> : children;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <GuestRoute>
            <LoginPage />
          </GuestRoute>
        }
      />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
