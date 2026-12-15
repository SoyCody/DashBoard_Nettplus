import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Card } from '../../components/ui/Card';
import { Pagination } from '../../components/ui/Pagination';
import { Button } from '../../components/ui/Button';
import { apiRequest } from '../../lib/api';

type AuditUser = { id: number; usuario: string; nombres: string; apellidos: string };
type AuditEntry = {
  id: number;
  fechaHora: string;
  accion: string;
  detalle: string;
  valorAnterior: unknown;
  valorNuevo: unknown;
  usuarioId: number | null;
  usuarioNombre: string;
};
type AuditResponse = {
  records: AuditEntry[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};
type AuditFilters = { dateFrom: string; dateTo: string; userId: string; search: string };

const emptyFilters: AuditFilters = { dateFrom: '', dateTo: '', userId: '', search: '' };

function formatValue(value: unknown) {
  return value === null || value === undefined ? 'Sin datos' : JSON.stringify(value, null, 2);
}

export function AuditPage() {
  const [users, setUsers] = useState<AuditUser[]>([]);
  const [filters, setFilters] = useState(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadEntries = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), pageSize: '20' });
    if (appliedFilters.dateFrom) params.set('dateFrom', appliedFilters.dateFrom);
    if (appliedFilters.dateTo) params.set('dateTo', appliedFilters.dateTo);
    if (appliedFilters.userId) params.set('userId', appliedFilters.userId);
    if (appliedFilters.search) params.set('search', appliedFilters.search);
    try {
      setData(await apiRequest<AuditResponse>(`/audit?${params.toString()}`));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'No se pudo cargar la auditoría.');
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, page]);

  useEffect(() => {
    void apiRequest<{ users: AuditUser[] }>('/audit/options')
      .then((response) => setUsers(response.users))
      .catch((caughtError: unknown) => {
        setError(caughtError instanceof Error ? caughtError.message : 'No se pudieron cargar los usuarios.');
      });
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const submitFilters = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm uppercase tracking-[0.18em] text-nettplus-blue">Administración</p>
        <h2 className="mt-1 text-2xl font-semibold text-slate-900">Bitácora de auditoría</h2>
        <p className="mt-1 text-sm text-slate-500">Registro de solo lectura de acciones y cambios realizados en el sistema.</p>
      </div>

      <Card>
        <form onSubmit={submitFilters} className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Desde
            <input type="date" value={filters.dateFrom} onChange={(event) => setFilters({ ...filters, dateFrom: event.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Hasta
            <input type="date" value={filters.dateTo} onChange={(event) => setFilters({ ...filters, dateTo: event.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Usuario
            <select value={filters.userId} onChange={(event) => setFilters({ ...filters, userId: event.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal">
              <option value="">Todos</option>
              {users.map((user) => <option key={user.id} value={user.id}>{user.nombres} {user.apellidos} ({user.usuario})</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Acción o detalle
            <input value={filters.search} maxLength={100} onChange={(event) => setFilters({ ...filters, search: event.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" placeholder="Buscar en la bitácora" />
          </label>
          <div className="flex items-end">
            <Button type="submit" disabled={loading}>Filtrar</Button>
          </div>
        </form>
      </Card>

      {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Fecha y hora</th>
                <th className="px-4 py-3">Usuario</th>
                <th className="px-4 py-3">Acción</th>
                <th className="px-4 py-3">Detalle y cambios</th>
              </tr>
            </thead>
            <tbody>
              {!loading && data?.records.map((record) => (
                <tr key={record.id} className="border-t border-slate-100 align-top">
                  <td className="whitespace-nowrap px-4 py-3">{new Date(record.fechaHora).toLocaleString('es-EC')}</td>
                  <td className="px-4 py-3">{record.usuarioNombre}</td>
                  <td className="px-4 py-3 font-medium">{record.accion}</td>
                  <td className="max-w-xl px-4 py-3">
                    <p>{record.detalle}</p>
                    {record.valorAnterior !== null || record.valorNuevo !== null ? (
                      <details className="mt-2 text-xs">
                        <summary className="cursor-pointer font-medium text-nettplus-blue">Ver valores registrados</summary>
                        <div className="mt-2 grid gap-2 lg:grid-cols-2">
                          <div>
                            <p className="mb-1 font-semibold">Anterior</p>
                            <pre className="max-h-48 overflow-auto rounded bg-slate-50 p-2">{formatValue(record.valorAnterior)}</pre>
                          </div>
                          <div>
                            <p className="mb-1 font-semibold">Nuevo</p>
                            <pre className="max-h-48 overflow-auto rounded bg-slate-50 p-2">{formatValue(record.valorNuevo)}</pre>
                          </div>
                        </div>
                      </details>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!loading && data?.records.length === 0 ? (
                <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-500">No hay acciones para los filtros seleccionados.</td></tr>
              ) : null}
              {loading ? (
                <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-500">Cargando auditoría...</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {data ? <Pagination {...data.pagination} onPageChange={setPage} /> : null}
      </Card>
    </div>
  );
}
