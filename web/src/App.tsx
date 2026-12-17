import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useAuth } from './context/AuthContext';
import { ArticulosPage } from './pages/ArticulosPage';
import { CajasPage } from './pages/CajasPage';
import { CanchasHorariosPage } from './pages/CanchasHorariosPage';
import { ClientesPage } from './pages/ClientesPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { ReservasPage } from './pages/ReservasPage';
import { UsuariosPage } from './pages/UsuariosPage';
import { VentasPosPage } from './pages/VentasPosPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { usuario, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Verificando sesión...
      </div>
    );
  }
  if (!usuario) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export function App() {
  const { usuario } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="reservas" element={<ReservasPage />} />
        <Route path="canchas" element={<CanchasHorariosPage />} />
        <Route path="pos" element={<VentasPosPage />} />
        <Route path="cajas" element={<CajasPage />} />
        <Route path="articulos" element={<ArticulosPage />} />
        <Route path="clientes" element={<ClientesPage />} />
        {usuario?.rol === 'admin' && <Route path="usuarios" element={<UsuariosPage />} />}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
