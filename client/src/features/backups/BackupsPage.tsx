import { useCallback, useEffect, useState } from 'react';
import { Download, HardDriveDownload } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Pagination } from '../../components/ui/Pagination';
import { apiRequest, downloadApiFile } from '../../lib/api';

type BackupRecord = {
  id: number;
  fechaHora: string;
  tamano: string;
  estado: string;
  nombreArchivo: string;
  disponible: boolean;
};
type BackupResponse = {
  records: BackupRecord[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  schedule: { time: string; timeZone: string };
};

function displayStatus(record: BackupRecord) {
  if (record.estado === 'fallido') return 'Fallido';
  return record.disponible ? 'Disponible' : 'Archivo no disponible';
}

export function BackupsPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<BackupResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadBackups = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await apiRequest<BackupResponse>(`/backups?page=${page}&pageSize=20`));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'No se pudo cargar el catálogo de respaldos.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadBackups();
  }, [loadBackups]);

  const createBackup = async () => {
    setCreating(true);
    setError('');
    setNotice('');
    try {
      const response = await apiRequest<{ backup: BackupRecord }>('/backups', { method: 'POST' });
      setNotice(`Respaldo creado: ${response.backup.nombreArchivo} (${response.backup.tamano}).`);
      setPage(1);
      if (page === 1) await loadBackups();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'No se pudo crear el respaldo.');
    } finally {
      setCreating(false);
    }
  };

  const downloadBackup = async (record: BackupRecord) => {
    setDownloadingId(record.id);
    setError('');
    setNotice('');
    try {
      await downloadApiFile(`/backups/${record.id}/download`, record.nombreArchivo);
      setNotice(`Se descargó ${record.nombreArchivo}.`);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'No se pudo descargar el respaldo.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.18em] text-nettplus-blue">Administración</p>
          <h2 className="mt-1 text-2xl font-semibold text-slate-900">Respaldos</h2>
          <p className="mt-1 text-sm text-slate-500">Catálogo de copias de seguridad de PostgreSQL, fuera del acceso público de la aplicación.</p>
        </div>
        <Button type="button" icon={<HardDriveDownload className="h-4 w-4" />} disabled={creating || loading} onClick={() => void createBackup()}>
          {creating ? 'Creando respaldo...' : 'Crear respaldo ahora'}
        </Button>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-800">Copia automática diaria</p>
          <p className="mt-1 text-sm text-slate-500">Programada a las {data?.schedule.time ?? '02:00'} ({data?.schedule.timeZone ?? 'America/Guayaquil'}).</p>
        </div>
        <p className="text-xs text-slate-500">Los archivos se conservan; no hay borrado automático ni restauración desde esta pantalla.</p>
      </Card>

      {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p> : null}

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Fecha y hora</th>
                <th className="px-4 py-3">Archivo</th>
                <th className="px-4 py-3">Tamaño</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Acción</th>
              </tr>
            </thead>
            <tbody>
              {!loading && data?.records.map((record) => (
                <tr key={record.id} className="border-t border-slate-100">
                  <td className="whitespace-nowrap px-4 py-3">{new Date(record.fechaHora).toLocaleString('es-EC')}</td>
                  <td className="px-4 py-3 font-medium">{record.nombreArchivo}</td>
                  <td className="px-4 py-3">{record.tamano}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${record.disponible ? 'bg-emerald-50 text-emerald-700' : record.estado === 'fallido' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>
                      {displayStatus(record)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Button type="button" variant="secondary" icon={<Download className="h-4 w-4" />} disabled={!record.disponible || downloadingId === record.id} onClick={() => void downloadBackup(record)}>
                      {downloadingId === record.id ? 'Descargando...' : 'Descargar'}
                    </Button>
                  </td>
                </tr>
              ))}
              {!loading && data?.records.length === 0 ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-500">Aún no hay respaldos registrados.</td></tr>
              ) : null}
              {loading ? (
                <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-500">Cargando respaldos...</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {data ? <Pagination {...data.pagination} onPageChange={setPage} /> : null}
      </Card>
    </div>
  );
}
