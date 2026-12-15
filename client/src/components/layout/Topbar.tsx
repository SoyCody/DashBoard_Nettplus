import { CalendarDays, LogOut, Store, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';

export function Topbar({ role, userName, onLogout }: { role: string; userName: string; onLogout: () => void }) {
  const [now, setNow] = useState(() => new Date());
  const [siteName, setSiteName] = useState<string | null>(null);
  const [siteLoaded, setSiteLoaded] = useState(false);
  const [siteError, setSiteError] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    let active = true;
    const loadSiteName = async () => {
      try {
        const response = await apiRequest<{ siteName: string | null }>('/site-info');
        if (active) {
          setSiteName(response.siteName);
          setSiteLoaded(true);
          setSiteError(false);
        }
      } catch {
        if (active) {
          setSiteLoaded(true);
          setSiteError(true);
        }
      }
    };
    const handleSiteUpdated = (event: Event) => {
      const updatedName = (event as CustomEvent<string>).detail.trim();
      setSiteName(updatedName || null);
      setSiteLoaded(true);
      setSiteError(false);
    };

    window.addEventListener('nettplus:site-updated', handleSiteUpdated);
    void loadSiteName();
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('nettplus:site-updated', handleSiteUpdated);
    };
  }, []);

  const dateParts = new Intl.DateTimeFormat('es-EC', {
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Guayaquil',
  }).formatToParts(now);
  const month = dateParts.find((part) => part.type === 'month')?.value ?? '';
  const year = dateParts.find((part) => part.type === 'year')?.value ?? '';
  const formattedMonth = month ? `${month[0].toLocaleUpperCase('es-EC')}${month.slice(1)}` : '';
  const locationLabel = siteError
    ? 'Sede no disponible'
    : !siteLoaded
      ? 'Cargando sede...'
      : siteName ?? 'Sede sin configurar';

  return (
    <header className="flex h-16 items-center justify-between bg-nettplus-navy px-6 shadow-soft">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 rounded-lg bg-nettplus-royal px-3 py-1.5 text-[13px] font-semibold leading-[18px] tracking-[0.01em] text-white">
          <Store className="h-4 w-4 text-nettplus-neon" />
          <span title={siteError ? 'No se pudo consultar la sede configurada.' : undefined}>Sede: {locationLabel}</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-nettplus-deep px-3 py-1.5 text-[13px] font-medium leading-[18px] tracking-[0.01em] text-nettplus-lavender">
          <CalendarDays className="h-4 w-4" />
          <span>{formattedMonth}, {year}</span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-3 pl-2">
          <div className="text-right">
            <p className="text-base font-semibold leading-5 tracking-[-0.005em] text-white">{userName}</p>
            <p className="text-[11px] font-semibold leading-4 tracking-[0.04em] text-nettplus-periwinkle">{role}</p>
          </div>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-nettplus-deep text-white">
            <User className="h-4 w-4" />
          </div>
        </div>
        <button
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-lg bg-nettplus-royal px-3 py-1.5 text-[13px] font-medium leading-[18px] tracking-[0.01em] text-white transition hover:bg-nettplus-deep"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </header>
  );
}
