import { BarChart3, CalendarDays, Clock3, UserCheck } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '../../components/ui/Card';

type MetricTone = 'featured' | 'primary' | 'neutral' | 'danger';

const metrics: Array<{ label: string; value: string; icon: typeof UserCheck; tone: MetricTone }> = [
  { label: 'Puntualidad', value: '94.8%', icon: UserCheck, tone: 'featured' },
  { label: 'Asistencia', value: '96.2%', icon: CalendarDays, tone: 'primary' },
  { label: 'Atrasos', value: '18', icon: Clock3, tone: 'neutral' },
  { label: 'Min. atraso', value: '345', icon: BarChart3, tone: 'neutral' },
  { label: 'Ausencias', value: '12', icon: CalendarDays, tone: 'danger' },
];

const metricStyles: Record<MetricTone, { card: string; label: string; value: string; icon: string }> = {
  featured: {
    card: 'bg-nettplus-navy text-white',
    label: 'text-nettplus-on-navy-muted',
    value: 'text-white',
    icon: 'bg-nettplus-deep text-nettplus-lime',
  },
  primary: {
    card: 'bg-white',
    label: 'text-nettplus-muted',
    value: 'text-nettplus-deep',
    icon: 'bg-nettplus-surface-high text-nettplus-primary',
  },
  neutral: {
    card: 'bg-white',
    label: 'text-nettplus-muted',
    value: 'text-nettplus-ink',
    icon: 'bg-nettplus-surface-container text-nettplus-primary',
  },
  danger: {
    card: 'bg-white',
    label: 'text-nettplus-muted',
    value: 'text-nettplus-red',
    icon: 'bg-nettplus-red-container text-nettplus-red',
  },
};

const attendanceTrend = [
  { date: 'Lun', punctual: 90, total: 100 },
  { date: 'Mar', punctual: 84, total: 100 },
  { date: 'Mié', punctual: 92, total: 100 },
  { date: 'Jue', punctual: 88, total: 100 },
  { date: 'Vie', punctual: 96, total: 100 },
  { date: 'Sáb', punctual: 98, total: 100 },
];

const delayByDepartment = [
  { department: 'Operación', value: 42 },
  { department: 'Ventas', value: 26 },
  { department: 'Finanzas', value: 18 },
  { department: 'Soporte', value: 12 },
  { department: 'Administración', value: 9 },
];

const departmentBarColors = ['#0033D3', '#0A2A8F', '#1F4BFF', '#3F56B9', '#757684'];

const distribution = [
  { name: 'Puntual', value: 78, color: '#0033D3' },
  { name: 'Atraso', value: 15, color: '#B9F612' },
  { name: 'Ausencia', value: 7, color: '#0A2A8F' },
];

const collaborators = [
  { code: 'NET-1024', name: 'Ana Cárdenas', department: 'Operación', delays: 3, minutes: 42, absences: 1, punctuality: '96%', attendance: '97%' },
  { code: 'NET-1201', name: 'Daniel Flores', department: 'Ventas', delays: 5, minutes: 58, absences: 2, punctuality: '93%', attendance: '94%' },
  { code: 'NET-3412', name: 'Patricia Salazar', department: 'Administración', delays: 1, minutes: 18, absences: 0, punctuality: '99%', attendance: '100%' },
  { code: 'NET-2108', name: 'Luis Andrade', department: 'Soporte', delays: 2, minutes: 29, absences: 1, punctuality: '95%', attendance: '96%' },
];

const tooltipStyle = {
  borderRadius: 8,
  border: 'none',
  boxShadow: '0 4px 16px rgba(0, 23, 99, 0.12)',
  fontFamily: 'Hanken Grotesk, sans-serif',
  fontSize: 12,
  color: '#131B2E',
};

function PercentChip({ value }: { value: string }) {
  const numeric = Number.parseFloat(value);
  const style = numeric >= 98
    ? 'bg-nettplus-lime font-bold text-nettplus-on-lime'
    : numeric >= 90
      ? 'bg-nettplus-surface-container font-semibold text-nettplus-primary'
      : 'bg-nettplus-red-container font-semibold text-nettplus-red';
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-body ${style}`}>{value}</span>;
}

function initials(name: string) {
  return name.split(' ').map((part) => part[0]).slice(0, 2).join('');
}

function ChartHeader({ eyebrow, title, eyebrowClass = 'text-nettplus-muted', titleClass = 'text-nettplus-ink', aside }: {
  eyebrow: string;
  title: string;
  eyebrowClass?: string;
  titleClass?: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="space-y-1 pt-1">
        <p className={`eyebrow ${eyebrowClass}`}>{eyebrow}</p>
        <h3 className={`text-title font-semibold ${titleClass}`}>{title}</h3>
      </div>
      {aside}
    </div>
  );
}

export function DashboardPage() {
  const totalDelays = delayByDepartment.reduce((sum, item) => sum + item.value, 0);
  const maxDelay = Math.max(...delayByDepartment.map((item) => item.value));
  const punctualShare = distribution[0];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <p className="eyebrow text-nettplus-primary">Dashboard</p>
          <h2 className="mt-1 text-h2 font-bold text-nettplus-deep">Indicadores del periodo</h2>
        </div>
        <div className="inline-flex items-center gap-2 rounded-lg bg-nettplus-primary px-3 py-1.5 text-body-sm font-semibold text-white">
          <CalendarDays className="h-4 w-4" />
          Periodo: Julio 2026
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-5 gap-4">
        {metrics.map(({ label, value, icon: Icon, tone }) => {
          const style = metricStyles[tone];
          return (
            <div key={label} className={`relative overflow-hidden rounded-xl p-5 shadow-card ${style.card}`}>
              {tone === 'featured' ? (
                <span className="pointer-events-none absolute -bottom-8 -right-8 h-24 w-24 rounded-full bg-nettplus-lime opacity-30 blur-2xl" />
              ) : null}
              <div className="relative flex items-start justify-between gap-2">
                <p className={`eyebrow pt-2 ${style.label}`}>{label}</p>
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.icon}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className={`relative mt-4 text-display font-bold ${style.value}`}>{value}</p>
            </div>
          );
        })}
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-[1fr_1.27fr_0.8fr] gap-4">
        <Card className="flex flex-col">
          <ChartHeader
            eyebrow="Deptos."
            title="Atrasos por departamento"
            aside={
              <span className="rounded-lg bg-nettplus-surface-container px-2.5 py-1 text-body-sm font-bold text-nettplus-primary">
                {totalDelays} Total
              </span>
            }
          />
          <div className="mt-5 flex-1 space-y-3.5">
            {delayByDepartment.map((item, index) => (
              <div key={item.department} className="space-y-1">
                <div className="flex items-center justify-between text-body-sm">
                  <span className="font-medium text-nettplus-ink">{item.department}</span>
                  <span className="font-semibold text-nettplus-deep">
                    {item.value} ({Math.round((item.value / totalDelays) * 100)}%)
                  </span>
                </div>
                <div className="h-3 rounded-full bg-nettplus-surface-container">
                  <div
                    className="h-3 rounded-full"
                    style={{ width: `${(item.value / maxDelay) * 100}%`, backgroundColor: departmentBarColors[index % departmentBarColors.length] }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="flex flex-col rounded-xl bg-nettplus-navy p-5 shadow-card">
          <ChartHeader
            eyebrow="Puntualidad"
            title="Tendencia diaria"
            eyebrowClass="text-nettplus-lime"
            titleClass="text-white"
          />
          <div className="mt-4 h-56 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={attendanceTrend}>
                <defs>
                  <linearGradient id="colorPunctual" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="5%" stopColor="#B9F612" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#B9F612" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.1)" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: '#BAC3FF', fontSize: 11, fontWeight: 600 }} />
                <YAxis tickLine={false} axisLine={false} domain={[70, 100]} tick={{ fill: '#BAC3FF', fontSize: 11, fontWeight: 600 }} width={32} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="punctual"
                  stroke="#B9F612"
                  fill="url(#colorPunctual)"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#0A2A8F', stroke: '#B9F612', strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: '#B9F612', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <Card className="flex flex-col">
          <ChartHeader eyebrow="Estados" title="Distribución" />
          <div className="relative mt-3 h-40">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={distribution} dataKey="value" nameKey="name" innerRadius={52} outerRadius={70} paddingAngle={3} stroke="none">
                  {distribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-h2 font-bold text-nettplus-deep">{punctualShare.value}%</span>
              <span className="text-label font-medium text-nettplus-muted">{punctualShare.name}</span>
            </div>
          </div>
          <ul className="mt-4 space-y-2">
            {distribution.map((entry) => (
              <li key={entry.name} className="flex items-center justify-between text-body-sm">
                <span className="flex items-center gap-2 font-medium text-nettplus-ink">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: entry.color }} />
                  {entry.name}
                </span>
                <span className="font-semibold text-nettplus-deep">{entry.value}%</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Tabla de colaboradores */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between gap-4 p-5">
          <h3 className="text-h3 font-bold text-nettplus-deep">Colaboradores</h3>
          <button className="secondary-button h-9 px-3.5">Ver todos</button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-body text-nettplus-ink">
            <thead className="bg-nettplus-surface-low text-body-sm font-semibold tracking-[0.65px] text-nettplus-deep">
              <tr>
                <th className="px-4 py-4">Código</th>
                <th className="px-4 py-4">Colaborador</th>
                <th className="px-4 py-4">Departamento</th>
                <th className="px-4 py-4">Atrasos</th>
                <th className="px-4 py-4">Min. atraso</th>
                <th className="px-4 py-4">Ausencias</th>
                <th className="px-4 py-4">% puntualidad</th>
                <th className="px-4 py-4">% asistencia</th>
              </tr>
            </thead>
            <tbody>
              {collaborators.map((person, index) => (
                <tr key={person.code} className="border-t border-nettplus-surface-container even:bg-nettplus-surface-low">
                  <td className="px-4 py-4 font-semibold text-nettplus-deep">{person.code}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-body-sm font-semibold text-white ${index % 2 === 0 ? 'bg-nettplus-navy' : 'bg-nettplus-primary'}`}>
                        {initials(person.name)}
                      </span>
                      <span className="font-semibold">{person.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-4">{person.department}</td>
                  <td className={`px-4 py-4 ${person.delays >= 3 ? 'font-semibold text-nettplus-red' : ''}`}>{person.delays}</td>
                  <td className={`px-4 py-4 ${person.delays >= 3 ? 'font-semibold text-nettplus-red' : ''}`}>{person.minutes} min</td>
                  <td className="px-4 py-4">{person.absences}</td>
                  <td className="px-4 py-4"><PercentChip value={person.punctuality} /></td>
                  <td className="px-4 py-4"><PercentChip value={person.attendance} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
