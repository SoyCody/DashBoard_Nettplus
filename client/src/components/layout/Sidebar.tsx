import { BarChart3, DatabaseBackup, FileText, LayoutDashboard, Settings, ShieldCheck, Upload, Users } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { AppRole } from '../../features/auth/AuthContext';

type MenuItem = { label: string; to: string; icon: typeof LayoutDashboard };

const roleMenus: Record<AppRole, MenuItem[]> = {
  asistente_rrhh: [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Importar', to: '/importar', icon: Upload },
    { label: 'Historial', to: '/historial', icon: FileText },
    { label: 'Resumen diario', to: '/resumen-diario', icon: BarChart3 },
    { label: 'Reportes', to: '/reportes/mensual', icon: ShieldCheck },
  ],
  jefe_rrhh: [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Historial', to: '/historial', icon: FileText },
    { label: 'Resumen diario', to: '/resumen-diario', icon: BarChart3 },
    { label: 'Reportes', to: '/reportes/mensual', icon: ShieldCheck },
  ],
  administrador: [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Importar', to: '/importar', icon: Upload },
    { label: 'Historial', to: '/historial', icon: FileText },
    { label: 'Resumen diario', to: '/resumen-diario', icon: BarChart3 },
    { label: 'Reportes', to: '/reportes/mensual', icon: ShieldCheck },
    { label: 'Usuarios', to: '/usuarios', icon: Users },
    { label: 'Parámetros', to: '/parametros', icon: Settings },
    { label: 'Auditoría', to: '/auditoria', icon: DatabaseBackup },
    { label: 'Respaldos', to: '/respaldos', icon: DatabaseBackup },
  ],
};

// Rutas que el diseño agrupa bajo "Administración"
const adminRoutes = new Set(['/usuarios', '/parametros', '/auditoria', '/respaldos']);

function NavItem({ label, to, icon: Icon }: MenuItem) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2.5 text-body transition ${
          isActive
            ? 'bg-nettplus-lime font-medium text-nettplus-on-lime shadow-lime'
            : 'text-nettplus-on-navy hover:bg-white/10 hover:text-white'
        }`
      }
    >
      <Icon className="h-[18px] w-[18px] shrink-0" />
      <span>{label}</span>
    </NavLink>
  );
}

function SectionLabel({ children }: { children: string }) {
  return <p className="eyebrow px-3 pb-2 pt-4 text-nettplus-on-navy-label">{children}</p>;
}

export function Sidebar({ role }: { role: AppRole }) {
  const items = roleMenus[role];
  const mainItems = items.filter((item) => !adminRoutes.has(item.to));
  const adminItems = items.filter((item) => adminRoutes.has(item.to));

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col bg-nettplus-navy text-white shadow-card">
      <div className="px-6 pb-5 pt-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-nettplus-lime text-h3 font-bold text-nettplus-deep">N</div>
          <div>
            <p className="text-title font-bold leading-5 tracking-[-0.4px]">NETTPLUS</p>
            <p className="eyebrow text-nettplus-on-navy-muted">Nómina</p>
          </div>
        </div>
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-nettplus-primary px-2 py-0.5">
          <span className="h-1.5 w-1.5 rounded-full bg-nettplus-lime" />
          <span className="text-label font-semibold text-white">The Power of Fiber</span>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-6">
        <SectionLabel>Gestión & Nómina</SectionLabel>
        {mainItems.map((item) => <NavItem key={item.to} {...item} />)}
        {adminItems.length > 0 ? (
          <>
            <SectionLabel>Administración</SectionLabel>
            {adminItems.map((item) => <NavItem key={item.to} {...item} />)}
          </>
        ) : null}
      </nav>
    </aside>
  );
}
