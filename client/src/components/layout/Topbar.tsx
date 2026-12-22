import { Bell, LogOut, Search } from 'lucide-react';

export function Topbar({ role, userName, onLogout }: { role: string; userName: string; onLogout: () => void }) {
  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between bg-nettplus-navy px-6 shadow-card">
      <div className="flex items-center gap-2 rounded-lg bg-nettplus-deep px-3 py-1.5 text-body-sm font-medium text-nettplus-on-navy-muted">
        <Search className="h-4 w-4" />
        <span>Buscar</span>
      </div>

      <div className="flex items-center gap-4">
        <button className="flex h-8 w-8 items-center justify-center rounded-lg bg-nettplus-deep text-nettplus-on-navy-muted transition hover:text-white">
          <Bell className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-title font-semibold leading-5 text-white">{userName}</p>
            <p className="text-label font-semibold tracking-[0.44px] text-nettplus-on-navy-label">{role}</p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-nettplus-deep text-caption font-semibold text-white">
            {userName.split(' ').map((part) => part[0]).slice(0, 2).join('')}
          </div>
        </div>
        <button
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-lg bg-nettplus-primary px-3 py-1.5 text-body-sm font-medium text-white transition hover:bg-nettplus-blue"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </header>
  );
}
