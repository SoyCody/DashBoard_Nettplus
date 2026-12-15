import type { ReactNode } from 'react';
import {
  AlarmClockCheck,
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  Building2,
  CalendarDays,
  ChevronDown,
  Eye,
  Filter,
  RotateCcw,
  Search,
  Sheet,
  Timer,
  UserRoundX,
  UserSearch,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Area, AreaChart, CartesianGrid, Dot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '../../components/ui/Button';
import { Pagination } from '../../components/ui/Pagination';
import { apiRequest, downloadApiFile } from '../../lib/api';

type Department = { id: number; nombre: string };
type Period = { month: string; hasRecords: boolean };
type DashboardOptions = { departments: Department[]; periods: Period[]; defaultMonth: string };
type SortKey = 'code' | 'name' | 'department' | 'delays' | 'minutes' | 'absences' | 'punctuality' | 'attendance';
type DashboardRow = {
  colaboradorId: number;
  codigo: string;
  nombre: string;
  departamento: string;
  registros: number;
  atrasos: number;
  minutosAtraso: number;
  ausencias: number;
  puntualidad: number;
  asistencia: number;
};
type DashboardData = {
  month: string;
  summary: {
    registros: number;
    colaboradores: number;
    presentes: number;
    puntuales: number;
    atrasos: number;
    ausencias: number;
    novedades: number;
    minutosAtraso: number;
    asistenciaPorcentaje: number;
    puntualidadPorcentaje: number;
    promedioMinutosAtraso: number;
  };
  attendanceTrend: Array<{ fecha: string; registros: number; presentes: number; porcentaje: number }>;
  delaysByDepartment: Array<{ departamento: string; atrasos: number; porcentaje: number; color: string }>;
  markingDistribution: Array<{ estado: string; label: string; registros: number; color: string }>;
  collaborators: DashboardRow[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};
type CollaboratorDetails = {
  collaborator: { id: number; codigo: string; nombre: string; departamento: string; turno: string };
  records: Array<{
    fecha: string;
    horaEntrada: string | null;
    horaSalida: string | null;
    minutosAtraso: number;
    estado: string;
    novedad: string | null;
    pendienteRevision: boolean;
  }>;
};
type DashboardFilters = { month: string; departmentId: string; search: string };

const pageSize = 8;
const card = 'rounded-xl bg-white shadow-soft';
const eyebrow = 'text-[11px] font-semibold uppercase leading-4 tracking-[0.08em]';

const toneClasses = {
  success: 'bg-nettplus-neon font-bold text-nettplus-neon-ink',
  info: 'bg-nettplus-haze font-semibold text-nettplus-royal',
  danger: 'bg-nettplus-danger-soft font-semibold text-nettplus-danger',
} as const;

function percentTone(value: number) {
  if (value >= 98) return toneClasses.success;
  if (value < 90) return toneClasses.danger;
  return toneClasses.info;
}

function Pill({ children, value }: { children: ReactNode; value: number }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-sm leading-5 ${percentTone(value)}`}>{children}</span>;
}

function KpiIcon({ className, children }: { className: string; children: ReactNode }) {
  return <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${className}`}>{children}</div>;
}

function FilterField({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-2">
      <span className={`${eyebrow} flex items-center gap-1.5 text-nettplus-ink/80`}>
        <span className="text-nettplus-royal">{icon}</span>
        {label}
      </span>
      {children}
    </label>
  );
}

function formatMonth(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('es-EC', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('es-EC', { timeZone: 'UTC' });
}

function SortHeader({
  label,
  sortKey,
  activeSort,
  sortOrder,
  onSort,
  align = 'left',
}: {
  label: string;
  sortKey: SortKey;
  activeSort: SortKey;
  sortOrder: 'asc' | 'desc';
  onSort: (key: SortKey) => void;
  align?: 'left' | 'center';
}) {
  const Icon = activeSort === sortKey ? (sortOrder === 'asc' ? ArrowUp : ArrowDown) : ArrowDown;
  return (
    <th className={`px-4 py-3 text-[13px] font-semibold text-nettplus-deep ${align === 'center' ? 'text-center' : 'text-left'}`}>
      <button type="button" onClick={() => onSort(sortKey)} className={`inline-flex items-center gap-1 hover:text-nettplus-royal ${align === 'center' ? 'justify-center' : ''}`}>
        {label}
        <Icon className={`h-3.5 w-3.5 shrink-0 ${activeSort === sortKey ? 'text-nettplus-royal' : 'text-slate-400'}`} />
      </button>
    </th>
  );
}

export function DashboardPage() {
  const [options, setOptions] = useState<DashboardOptions | null>(null);
  const [filters, setFilters] = useState<DashboardFilters>({ month: '', departmentId: '', search: '' });
  const [appliedFilters, setAppliedFilters] = useState<DashboardFilters | null>(null);
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedCollaboratorId, setSelectedCollaboratorId] = useState<number | null>(null);
  const [details, setDetails] = useState<CollaboratorDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<DashboardOptions>('/dashboard/options')
      .then((response) => {
        if (!active) return;
        setOptions(response);
        const initialFilters = { month: response.defaultMonth, departmentId: '', search: '' };
        setFilters(initialFilters);
        setAppliedFilters(initialFilters);
      })
      .catch((caughtError: unknown) => {
        if (active) setError(caughtError instanceof Error ? caughtError.message : 'No se pudieron cargar los filtros del dashboard.');
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!appliedFilters?.month) return;
    setLoading(true);
    setError('');
    setNotice('');
    const params = new URLSearchParams({
      month: appliedFilters.month,
      page: String(page),
      pageSize: String(pageSize),
      sortBy,
      sortOrder,
    });
    if (appliedFilters.departmentId) params.set('departmentId', appliedFilters.departmentId);
    if (appliedFilters.search) params.set('search', appliedFilters.search);
    try {
      setData(await apiRequest<DashboardData>(`/dashboard?${params.toString()}`));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'No se pudieron cargar los indicadores.');
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, page, sortBy, sortOrder]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const submitFilters = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const resetFilters = () => {
    const month = options?.defaultMonth ?? '';
    const reset = { month, departmentId: '', search: '' };
    setFilters(reset);
    setPage(1);
    setAppliedFilters(reset);
    setSortBy('name');
    setSortOrder('asc');
  };

  const changeSort = (key: SortKey) => {
    const order = sortBy === key && sortOrder === 'asc' ? 'desc' : 'asc';
    setSortBy(key);
    setSortOrder(order);
    setPage(1);
  };

  const exportReport = async () => {
    if (!appliedFilters?.month) return;
    setDownloading(true);
    setError('');
    setNotice('');
    const params = new URLSearchParams({
      month: appliedFilters.month,
      page: '1',
      pageSize: String(pageSize),
      sortBy,
      sortOrder,
    });
    if (appliedFilters.departmentId) params.set('departmentId', appliedFilters.departmentId);
    if (appliedFilters.search) params.set('search', appliedFilters.search);
    try {
      await downloadApiFile(`/dashboard/export.xlsx?${params.toString()}`, `nettplus_indicadores_${appliedFilters.month}.xlsx`);
      setNotice('Indicadores exportados a Excel.');
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'No se pudo exportar el dashboard.');
    } finally {
      setDownloading(false);
    }
  };

  const showCollaboratorDetails = async (collaboratorId: number) => {
    setSelectedCollaboratorId(collaboratorId);
    setDetails(null);
    setDetailsError('');
    setLoadingDetails(true);
    try {
      setDetails(await apiRequest<CollaboratorDetails>(
        `/dashboard/collaborators/${collaboratorId}?month=${encodeURIComponent(appliedFilters?.month ?? '')}`,
      ));
    } catch (caughtError) {
      setDetailsError(caughtError instanceof Error ? caughtError.message : 'No se pudo cargar el detalle del colaborador.');
    } finally {
      setLoadingDetails(false);
    }
  };

  const summary = data?.summary;
  const donutRadius = 42;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let donutOffset = 0;
  const distributionTotal = data?.markingDistribution.reduce((total, item) => total + item.registros, 0) ?? 0;
  const cards = [
    { title: 'Puntualidad', label: '% de registros puntuales', value: `${summary?.puntualidadPorcentaje.toFixed(1) ?? '0.0'}%`, icon: <BadgeCheck className="h-5 w-5" />, style: 'bg-nettplus-deep text-nettplus-neon' },
    { title: 'Asistencia efectiva', label: 'de los registros del período', value: `${summary?.asistenciaPorcentaje.toFixed(1) ?? '0.0'}%`, icon: <CalendarDays className="h-5 w-5" />, style: 'bg-nettplus-haze text-nettplus-royal' },
    { title: 'Atrasos y tardanzas', label: `${summary?.colaboradores ?? 0} colaboradores con registro`, value: String(summary?.atrasos ?? 0), icon: <AlarmClockCheck className="h-5 w-5" />, style: 'bg-nettplus-haze text-nettplus-deep' },
    { title: 'Minutos de atraso', label: `Promedio: ${summary?.promedioMinutosAtraso ?? 0} min por atraso`, value: String(summary?.minutosAtraso ?? 0), icon: <Timer className="h-5 w-5" />, style: 'bg-nettplus-haze text-nettplus-royal' },
    { title: 'Ausencias', label: 'registros del período', value: String(summary?.ausencias ?? 0), icon: <UserRoundX className="h-5 w-5" />, style: 'bg-nettplus-danger-soft text-nettplus-danger' },
  ];

  return (
    <div className="space-y-6 font-hanken text-nettplus-ink">
      <div>
        <p className="text-sm uppercase tracking-[0.18em] text-nettplus-blue">Indicadores de asistencia</p>
        <h2 className="mt-1 text-2xl font-semibold text-slate-900">Dashboard</h2>
        <p className="mt-1 text-sm text-slate-500">Métricas calculadas desde los registros diarios guardados en el sistema.</p>
      </div>

      <form onSubmit={submitFilters} className={`${card} flex flex-wrap items-end gap-4 p-4`}>
        <div className="flex min-w-[240px] flex-1 flex-wrap gap-3">
          <FilterField icon={<CalendarDays className="h-4 w-4" />} label="Período de asistencia">
            <div className="relative">
              <select required disabled={loadingOptions} value={filters.month} onChange={(event) => setFilters({ ...filters, month: event.target.value })} className="h-10 w-full appearance-none rounded-lg bg-nettplus-mist px-3 pr-8 text-sm text-nettplus-ink outline-none focus:ring-2 focus:ring-nettplus-royal/30">
                {!options ? <option value="">Cargando períodos...</option> : null}
                {options?.periods.map((period) => (
                  <option key={period.month} value={period.month}>
                    {formatMonth(period.month)}{period.hasRecords ? '' : ' (sin registros)'}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-nettplus-ink" />
            </div>
          </FilterField>
          <FilterField icon={<Building2 className="h-4 w-4" />} label="Departamento / Área">
            <div className="relative">
              <select disabled={loadingOptions} value={filters.departmentId} onChange={(event) => setFilters({ ...filters, departmentId: event.target.value })} className="h-10 w-full appearance-none rounded-lg bg-nettplus-mist px-3 pr-8 text-sm text-nettplus-ink outline-none focus:ring-2 focus:ring-nettplus-royal/30">
                <option value="">Todos los departamentos ({options?.departments.length ?? 0})</option>
                {options?.departments.map((department) => <option key={department.id} value={department.id}>{department.nombre}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-nettplus-ink" />
            </div>
          </FilterField>
          <FilterField icon={<UserSearch className="h-4 w-4" />} label="Colaborador">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input value={filters.search} maxLength={100} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="Buscar por código o nombre" className="h-10 w-full rounded-lg bg-nettplus-mist pl-9 pr-3 text-sm text-nettplus-ink outline-none placeholder:text-slate-500 focus:ring-2 focus:ring-nettplus-royal/30" />
            </div>
          </FilterField>
        </div>
        <div className="flex items-center gap-2.5">
          <Button type="button" variant="secondary" disabled={loadingOptions || loading} onClick={resetFilters} icon={<RotateCcw className="h-4 w-4" />}>Restablecer</Button>
          <Button type="submit" disabled={loadingOptions || loading} icon={<Filter className="h-4 w-4" />}>Aplicar filtros</Button>
        </div>
      </form>

      {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p> : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((item, index) => (
          <article key={item.title} className={`${index === 0 ? 'bg-gradient-to-br from-nettplus-navy via-nettplus-navy to-[#14389F] text-white' : card} flex min-h-44 flex-col p-5`}>
            <div className="flex items-center justify-between">
              <p className={`${eyebrow} ${index === 0 ? 'text-nettplus-lavender' : 'text-nettplus-ink/80'}`}>{item.title}</p>
              <KpiIcon className={item.style}>{item.icon}</KpiIcon>
            </div>
            <p className="mt-4 text-4xl font-bold tracking-[-0.02em]">{loading ? '—' : item.value}</p>
            <p className={`mt-auto pt-3 text-xs ${index === 0 ? 'text-nettplus-lavender' : 'text-slate-600'}`}>{item.label}</p>
          </article>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <article className="flex min-h-[360px] flex-col rounded-xl bg-nettplus-navy p-5 text-white shadow-soft xl:col-span-5">
          <div className="flex items-start justify-between">
            <div>
              <p className={`${eyebrow} text-nettplus-neon`}>{data ? formatMonth(data.month) : 'Período seleccionado'}</p>
              <h3 className="mt-2 text-base font-semibold">Tendencia diaria de asistencia</h3>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold text-nettplus-lavender">Promedio del período</p>
              <p className="mt-2 text-base font-bold text-nettplus-neon">{summary?.asistenciaPorcentaje.toFixed(1) ?? '0.0'}%</p>
            </div>
          </div>
          {data?.attendanceTrend.length ? (
            <div className="mt-3 min-h-[240px] flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.attendanceTrend} margin={{ top: 16, right: 8, bottom: 0, left: 8 }}>
                  <defs>
                    <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#B9F612" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#B9F612" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#BAC3FF" strokeOpacity={0.25} strokeDasharray="4 4" />
                  <YAxis hide domain={[0, 100]} />
                  <XAxis dataKey="fecha" tickFormatter={(value: string) => value.slice(8, 10)} tickLine={false} axisLine={false} tickMargin={12} tick={{ fill: '#BAC3FF', fontSize: 11, fontWeight: 600 }} />
                  <Tooltip
                    labelFormatter={(value) => formatDate(String(value))}
                    formatter={(value, name) => [name === 'porcentaje' ? `${value}%` : value, name === 'porcentaje' ? 'Asistencia' : 'Registros']}
                    contentStyle={{ color: '#0F172A' }}
                  />
                  <Area type="monotone" dataKey="porcentaje" stroke="#B9F612" strokeWidth={2.5} fill="url(#trendFill)" isAnimationActive={false} dot={(props: { cx?: number; cy?: number; payload?: { fecha: string } }) => <Dot key={props.payload?.fecha} cx={props.cx} cy={props.cy} r={3} fill="#0A2A8F" stroke="#B9F612" strokeWidth={2} />} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="flex flex-1 items-center justify-center text-sm text-nettplus-lavender">{loading ? 'Cargando tendencia...' : 'No hay registros diarios para este período.'}</p>
          )}
          <div className="mt-3 border-t border-white/10 pt-3 text-xs text-nettplus-lavender">
            {summary?.registros ?? 0} registros diarios · {summary?.presentes ?? 0} con presencia
          </div>
        </article>

        <article className={`${card} flex min-h-[360px] flex-col p-5 xl:col-span-4`}>
          <div>
            <p className={`${eyebrow} text-nettplus-ink/80`}>Distribución operativa</p>
            <h3 className="mt-2 text-base font-semibold">Atrasos por departamento</h3>
          </div>
          {data?.delaysByDepartment.length ? (
            <ul className="mt-5 space-y-4">
              {data.delaysByDepartment.map(({ departamento, atrasos, porcentaje, color }) => (
                <li key={departamento}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate">{departamento}</span>
                    <span className="shrink-0 font-semibold text-nettplus-deep">{atrasos} ({porcentaje}%)</span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-nettplus-haze">
                    <div className={`h-2 rounded-full ${color}`} style={{ width: `${porcentaje}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex flex-1 items-center justify-center text-sm text-slate-500">{loading ? 'Cargando departamentos...' : 'No hay atrasos registrados para este período.'}</p>
          )}
          <div className="mt-auto flex items-start gap-1.5 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <span>El total considera atrasos y tardanzas registrados.</span>
          </div>
        </article>

        <article className={`${card} flex min-h-[360px] flex-col p-5 xl:col-span-3`}>
          <p className={`${eyebrow} text-nettplus-ink/80`}>Calidad del registro</p>
          <h3 className="mt-2 text-base font-semibold">Distribución de estados</h3>
          <div className="relative mx-auto mt-5 h-32 w-32">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              <circle cx="50" cy="50" r={donutRadius} fill="none" stroke="#EAEDFF" strokeWidth="12" />
              {data?.markingDistribution.map((item) => {
                const percent = distributionTotal > 0 ? item.registros / distributionTotal : 0;
                const length = percent * donutCircumference;
                const segment = (
                  <circle
                    key={item.estado}
                    cx="50"
                    cy="50"
                    r={donutRadius}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={`${length} ${donutCircumference - length}`}
                    strokeDashoffset={-donutOffset}
                  />
                );
                donutOffset += length;
                return segment;
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-nettplus-deep">{summary?.registros ?? 0}</span>
              <span className="text-[11px] text-slate-600">registros</span>
            </div>
          </div>
          {data?.markingDistribution.length ? (
            <ul className="mt-auto space-y-2 text-[13px]">
              {data.markingDistribution.map((item) => (
                <li key={item.estado} className="flex items-start justify-between gap-2">
                  <span className="flex items-start gap-2">
                    <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.label}
                  </span>
                  <span className="whitespace-nowrap font-semibold text-nettplus-deep">{item.registros}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-auto text-center text-sm text-slate-500">{loading ? 'Cargando estados...' : 'Sin estados para mostrar.'}</p>
          )}
        </article>
      </section>

      <section className={`${card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-nettplus-deep">Asistencia por colaborador</h3>
              {data ? <span className="rounded-full bg-nettplus-royal px-2 py-0.5 text-[11px] font-semibold text-white">{formatMonth(data.month)}</span> : null}
            </div>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">Resumen calculado desde los registros diarios; el detalle conserva el estado y las novedades capturadas.</p>
          </div>
          <Button type="button" variant="secondary" disabled={loading || downloading || !data?.pagination.total} onClick={() => void exportReport()} icon={<Sheet className="h-4 w-4" />}>
            {downloading ? 'Exportando...' : 'Exportar (.XLSX)'}
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-nettplus-mist">
              <tr>
                <SortHeader label="Código" sortKey="code" activeSort={sortBy} sortOrder={sortOrder} onSort={changeSort} />
                <SortHeader label="Colaborador" sortKey="name" activeSort={sortBy} sortOrder={sortOrder} onSort={changeSort} />
                <SortHeader label="Departamento" sortKey="department" activeSort={sortBy} sortOrder={sortOrder} onSort={changeSort} />
                <SortHeader label="Atrasos" sortKey="delays" activeSort={sortBy} sortOrder={sortOrder} onSort={changeSort} align="center" />
                <SortHeader label="Min. atraso" sortKey="minutes" activeSort={sortBy} sortOrder={sortOrder} onSort={changeSort} align="center" />
                <SortHeader label="Ausencias" sortKey="absences" activeSort={sortBy} sortOrder={sortOrder} onSort={changeSort} align="center" />
                <SortHeader label="% Puntualidad" sortKey="punctuality" activeSort={sortBy} sortOrder={sortOrder} onSort={changeSort} align="center" />
                <SortHeader label="% Asistencia" sortKey="attendance" activeSort={sortBy} sortOrder={sortOrder} onSort={changeSort} align="center" />
                <th className="px-4 py-3 text-right text-[13px] font-semibold text-nettplus-deep">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {!loading && data?.collaborators.map((person) => (
                <tr key={person.colaboradorId} className="border-t border-nettplus-haze even:bg-nettplus-mist">
                  <td className="px-4 py-3 font-semibold text-nettplus-deep">{person.codigo}</td>
                  <td className="px-4 py-3 font-medium">{person.nombre}</td>
                  <td className="px-4 py-3">{person.departamento}</td>
                  <td className="px-4 py-3 text-center">{person.atrasos}</td>
                  <td className="px-4 py-3 text-center">{person.minutosAtraso} min</td>
                  <td className="px-4 py-3 text-center">{person.ausencias}</td>
                  <td className="px-4 py-3 text-center"><Pill value={person.puntualidad}>{person.puntualidad.toFixed(1)}%</Pill></td>
                  <td className="px-4 py-3 text-center"><Pill value={person.asistencia}>{person.asistencia.toFixed(1)}%</Pill></td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => void showCollaboratorDetails(person.colaboradorId)} className="rounded-lg p-1.5 text-nettplus-royal transition hover:bg-nettplus-haze" aria-label={`Ver detalle de ${person.nombre}`}>
                      <Eye className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && data?.collaborators.length === 0 ? (
                <tr><td colSpan={9} className="px-5 py-10 text-center text-slate-500">No hay registros que coincidan con los filtros.</td></tr>
              ) : null}
              {loading ? (
                <tr><td colSpan={9} className="px-5 py-10 text-center text-slate-500">Cargando indicadores...</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {data ? <Pagination {...data.pagination} onPageChange={setPage} /> : null}
      </section>

      {selectedCollaboratorId !== null ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="dashboard-detail-title" className="max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 id="dashboard-detail-title" className="text-xl font-semibold text-slate-900">Detalle de asistencia</h3>
                {details ? <p className="mt-1 text-sm text-slate-500">{details.collaborator.codigo} · {details.collaborator.nombre} · {details.collaborator.departamento} · {details.collaborator.turno}</p> : null}
              </div>
              <button type="button" onClick={() => setSelectedCollaboratorId(null)} aria-label="Cerrar detalle" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="max-h-[70vh] overflow-auto p-6">
              {detailsError ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{detailsError}</p> : null}
              {loadingDetails ? <p className="py-8 text-center text-sm text-slate-500">Cargando detalle...</p> : null}
              {!loadingDetails && details && details.records.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No hay registros para este colaborador en el período.</p> : null}
              {!loadingDetails && details?.records.length ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr><th className="px-3 py-2">Fecha</th><th className="px-3 py-2">Entrada</th><th className="px-3 py-2">Salida</th><th className="px-3 py-2">Estado</th><th className="px-3 py-2">Atraso</th><th className="px-3 py-2">Novedad / revisión</th></tr>
                    </thead>
                    <tbody>
                      {details.records.map((record) => (
                        <tr key={record.fecha} className="border-t border-slate-100">
                          <td className="whitespace-nowrap px-3 py-2">{formatDate(record.fecha)}</td>
                          <td className="px-3 py-2">{record.horaEntrada ?? '—'}</td>
                          <td className="px-3 py-2">{record.horaSalida ?? '—'}</td>
                          <td className="px-3 py-2">{record.estado}</td>
                          <td className="px-3 py-2">{record.minutosAtraso} min</td>
                          <td className="px-3 py-2">{record.novedad ?? (record.pendienteRevision ? 'Pendiente de revisión' : '—')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
