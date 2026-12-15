import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { apiRequest, downloadApiFile } from '../../lib/api';

type Department = { id: number; nombre: string };
type MonthlyReportRow = {
  colaboradorId: number;
  codigo: string;
  colaborador: string;
  departamento: string;
  diasRegistrados: number;
  presentes: number;
  puntuales: number;
  atrasos: number;
  ausencias: number;
  novedades: number;
  pendientesRevision: number;
  minutosAtraso: number;
};
type MonthlyReportData = {
  periodo: string;
  generadoEn: string;
  departamento: string;
  summary: Omit<MonthlyReportRow, 'colaboradorId' | 'codigo' | 'colaborador' | 'departamento'> & {
    colaboradores: number;
  };
  records: MonthlyReportRow[];
};

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function MonthlyReportsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [period, setPeriod] = useState(currentMonth);
  const [departmentId, setDepartmentId] = useState('');
  const [report, setReport] = useState<MonthlyReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<'xlsx' | 'pdf' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const queryString = useCallback(() => {
    const [year, month] = period.split('-');
    const params = new URLSearchParams({ year, month });
    if (departmentId) params.set('departmentId', departmentId);
    return params.toString();
  }, [departmentId, period]);

  const loadReport = useCallback(async () => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      setError('Selecciona un mes válido.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const response = await apiRequest<MonthlyReportData>(`/reports/monthly?${queryString()}`);
      setReport(response);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'No se pudo generar el reporte.');
    } finally {
      setLoading(false);
    }
  }, [period, queryString]);

  useEffect(() => {
    void apiRequest<{ departments: Department[] }>('/reports/monthly/options')
      .then((response) => setDepartments(response.departments))
      .catch((caughtError) => setError(caughtError instanceof Error ? caughtError.message : 'No se pudieron cargar los departamentos.'));
  }, []);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const submitFilters = (event: FormEvent) => {
    event.preventDefault();
    void loadReport();
  };

  const downloadReport = async (format: 'xlsx' | 'pdf') => {
    setDownloading(format);
    setError('');
    setNotice('');
    try {
      const filename = `nettplus_reporte_${period}.${format}`;
      await downloadApiFile(`/reports/monthly/export.${format}?${queryString()}`, filename);
      setNotice(`Reporte ${format.toUpperCase()} descargado.`);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'No se pudo descargar el reporte.');
    } finally {
      setDownloading(null);
    }
  };

  const summary = report?.summary;
  const cards = [
    ['Colaboradores', summary?.colaboradores ?? 0],
    ['Días registrados', summary?.diasRegistrados ?? 0],
    ['Presentes', summary?.presentes ?? 0],
    ['Puntuales', summary?.puntuales ?? 0],
    ['Atrasos', summary?.atrasos ?? 0],
    ['Ausencias', summary?.ausencias ?? 0],
    ['Minutos de atraso', summary?.minutosAtraso ?? 0],
  ];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm uppercase tracking-[0.18em] text-nettplus-blue">Análisis</p>
        <h2 className="mt-1 text-2xl font-semibold text-slate-900">Reportes mensuales</h2>
        <p className="mt-1 text-sm text-slate-500">Consolidado mensual de asistencia por colaborador.</p>
      </div>

      <Card>
        <form onSubmit={submitFilters} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Período
            <input type="month" required value={period} onChange={(event) => setPeriod(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Departamento
            <select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal">
              <option value="">Todos</option>
              {departments.map((department) => <option key={department.id} value={department.id}>{department.nombre}</option>)}
            </select>
          </label>
          <div className="flex items-end">
            <Button type="submit" disabled={loading}>Generar reporte</Button>
          </div>
        </form>
      </Card>

      {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">
            {report ? `Período ${report.periodo} · ${report.departamento}` : 'Reporte mensual'}
          </h3>
          {report ? <p className="text-xs text-slate-500">Generado {new Date(report.generadoEn).toLocaleString('es-EC')}</p> : null}
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            icon={<FileSpreadsheet className="h-4 w-4" />}
            disabled={loading || downloading !== null}
            onClick={() => void downloadReport('xlsx')}
          >
            {downloading === 'xlsx' ? 'Generando...' : 'Excel'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            icon={<FileText className="h-4 w-4" />}
            disabled={loading || downloading !== null}
            onClick={() => void downloadReport('pdf')}
          >
            {downloading === 'pdf' ? 'Generando...' : 'PDF'}
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {cards.map(([label, value]) => (
          <Card key={String(label)} className="p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{loading ? '—' : value}</p>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Colaborador</th>
                <th className="px-4 py-3">Departamento</th>
                <th className="px-4 py-3">Días</th>
                <th className="px-4 py-3">Presentes</th>
                <th className="px-4 py-3">Puntuales</th>
                <th className="px-4 py-3">Atrasos</th>
                <th className="px-4 py-3">Ausencias</th>
                <th className="px-4 py-3">Novedades</th>
                <th className="px-4 py-3">Pendientes</th>
                <th className="px-4 py-3">Min. atraso</th>
              </tr>
            </thead>
            <tbody>
              {!loading && report?.records.map((record) => (
                <tr key={record.colaboradorId} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium">{record.codigo}</td>
                  <td className="px-4 py-3">{record.colaborador}</td>
                  <td className="px-4 py-3">{record.departamento}</td>
                  <td className="px-4 py-3">{record.diasRegistrados}</td>
                  <td className="px-4 py-3">{record.presentes}</td>
                  <td className="px-4 py-3">{record.puntuales}</td>
                  <td className="px-4 py-3">{record.atrasos}</td>
                  <td className="px-4 py-3">{record.ausencias}</td>
                  <td className="px-4 py-3">{record.novedades}</td>
                  <td className="px-4 py-3">{record.pendientesRevision}</td>
                  <td className="px-4 py-3">{record.minutosAtraso}</td>
                </tr>
              ))}
              {!loading && report?.records.length === 0 ? (
                <tr><td colSpan={11} className="px-5 py-10 text-center text-slate-500">No hay asistencia registrada para este período.</td></tr>
              ) : null}
              {loading ? (
                <tr><td colSpan={11} className="px-5 py-10 text-center text-slate-500">Generando reporte...</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-sm text-slate-600">
          <span>{report?.records.length ?? 0} colaborador(es)</span>
          {report ? <span className="inline-flex items-center gap-1"><Download className="h-4 w-4" /> Exporta el reporte completo del período seleccionado</span> : null}
        </div>
      </Card>
    </div>
  );
}
