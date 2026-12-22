import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { AuthProvider, useAuth, type AppRole } from '../features/auth/AuthContext';
import { LoginPage } from '../features/auth/LoginPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { UsersPage } from '../features/users/UsersPage';

function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow text-nettplus-primary">Módulo</p>
        <h2 className="mt-1 text-h2 font-bold text-nettplus-deep">{title}</h2>
      </div>
      <div className="surface-card border-t-4 border-nettplus-blue p-8">
        <p className="max-w-2xl text-body text-nettplus-muted">{description}</p>
      </div>
    </div>
  );
}

function ProtectedShell() {
  const { user, logout } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <AppShell user={user} onLogout={() => { void logout(); }} />;
}

function RequireAuth() {
  const { user, loading, error } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="p-8 text-center text-body text-nettplus-muted">Verificando sesión...</div>;
  }
  if (error && !user) {
    return <div role="alert" className="m-8 rounded-lg bg-nettplus-red-container p-4 text-body text-nettplus-on-red-container">{error}</div>;
  }
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

function RequireRole({ allowed, children }: { allowed: AppRole[]; children: ReactNode }) {
  const { user } = useAuth();
  return user && allowed.includes(user.role)
    ? <>{children}</>
    : <Navigate to="/dashboard" replace />;
}

function LoginRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="p-8 text-center text-body text-nettplus-muted">Verificando sesión...</div>;
  }
  return user ? <Navigate to="/dashboard" replace /> : <LoginPage />;
}

function AppRoutes() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginRoute />} />

        <Route element={<RequireAuth />}>
          <Route element={<ProtectedShell />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/importar" element={<RequireRole allowed={['asistente_rrhh', 'administrador']}><PlaceholderPage title="Importar" description="Se implementará la zona de carga y validación de .xlsx/.xls en la Fase 6." /></RequireRole>} />
            <Route path="/historial" element={<RequireRole allowed={['asistente_rrhh', 'jefe_rrhh', 'administrador']}><PlaceholderPage title="Historial" description="Consulta de asistencia y novedades. Se habilitará en la Fase 8." /></RequireRole>} />
            <Route path="/resumen-diario" element={<RequireRole allowed={['asistente_rrhh', 'jefe_rrhh', 'administrador']}><PlaceholderPage title="Resumen diario" description="Vista consolidada por fecha y departamento. Se desarrollará en la Fase 9." /></RequireRole>} />
            <Route path="/reportes/mensual" element={<RequireRole allowed={['asistente_rrhh', 'jefe_rrhh', 'administrador']}><PlaceholderPage title="Reportes mensuales" description="Reporte consolidado con exportación Excel/PDF. Se implementará en la Fase 11." /></RequireRole>} />
            <Route path="/usuarios" element={<RequireRole allowed={['administrador']}><UsersPage /></RequireRole>} />
            <Route path="/parametros" element={<RequireRole allowed={['administrador']}><PlaceholderPage title="Parámetros" description="Colaboradores, turnos, tolerancias e inactividad de sesión. Fase 5." /></RequireRole>} />
            <Route path="/auditoria" element={<RequireRole allowed={['administrador']}><PlaceholderPage title="Auditoría" description="Registro de accesos y cambios seguros. Fase 12." /></RequireRole>} />
            <Route path="/respaldos" element={<RequireRole allowed={['administrador']}><PlaceholderPage title="Respaldos" description="Copia automática diaria y catálogo de respaldos. Fase 12." /></RequireRole>} />
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
