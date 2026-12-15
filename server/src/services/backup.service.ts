import { randomUUID } from 'node:crypto';
import { createWriteStream, existsSync, readdirSync } from 'node:fs';
import { lstat, mkdir, unlink } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { schedule } from 'node-cron';
import { count, desc, eq } from 'drizzle-orm';
import { db, pool } from '../config/db.js';
import env from '../config/env.js';
import { auditoria, respaldos } from '../db/schema.js';
import type { z } from 'zod';
import type { backupListSchema } from '../validators/backup.schema.js';

export type BackupListQuery = z.infer<typeof backupListSchema>;

const backupLockId = 81723051;

export class BackupServiceError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'BackupServiceError';
  }
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = bytes / 1024;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

function buildPgDumpEnvironment() {
  const databaseUrl = new URL(env.databaseUrl);
  const pgEnvironment: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    SystemRoot: process.env.SystemRoot,
    WINDIR: process.env.WINDIR,
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
    LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH,
    DYLD_LIBRARY_PATH: process.env.DYLD_LIBRARY_PATH,
    PGHOST: databaseUrl.hostname,
    PGPORT: databaseUrl.port || '5432',
    PGUSER: decodeURIComponent(databaseUrl.username),
    PGPASSWORD: decodeURIComponent(databaseUrl.password),
    PGDATABASE: decodeURIComponent(databaseUrl.pathname.slice(1)),
    PGCONNECT_TIMEOUT: '30',
    PGSSLMODE: databaseUrl.searchParams.get('sslmode') ?? process.env.PGSSLMODE ?? 'prefer',
  };
  const sslRootCert = databaseUrl.searchParams.get('sslrootcert');
  if (sslRootCert) pgEnvironment.PGSSLROOTCERT = sslRootCert;
  return pgEnvironment;
}

function getPgDumpExecutable() {
  if (env.pgDumpPath !== 'pg_dump' || process.platform !== 'win32') return env.pgDumpPath;

  const installDirectory = 'C:\\Program Files\\PostgreSQL';
  try {
    const versions = readdirSync(installDirectory, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && /^\d+(?:\.\d+)?$/.test(entry.name))
      .sort((left, right) => Number(right.name) - Number(left.name));
    for (const version of versions) {
      const executable = join(installDirectory, version.name, 'bin', 'pg_dump.exe');
      if (existsSync(executable)) return executable;
    }
  } catch (error) {
    if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 'ENOENT') {
      throw error;
    }
  }
  return env.pgDumpPath;
}

async function runPgDump(filePath: string) {
  const pgEnvironment = buildPgDumpEnvironment();
  const dumpProcess = spawn(getPgDumpExecutable(), [
    '--format=custom',
    '--no-owner',
    '--no-acl',
    '--no-password',
    '--host', pgEnvironment.PGHOST ?? '',
    '--port', pgEnvironment.PGPORT ?? '',
    '--username', pgEnvironment.PGUSER ?? '',
    '--dbname', pgEnvironment.PGDATABASE ?? '',
  ], {
    env: pgEnvironment,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  let stderr = '';
  dumpProcess.stderr.setEncoding('utf8');
  dumpProcess.stderr.on('data', (chunk: string) => {
    if (stderr.length < 4096) stderr += chunk.slice(0, 4096 - stderr.length);
  });

  const exit = new Promise<number>((resolveExit, rejectExit) => {
    dumpProcess.once('error', rejectExit);
    dumpProcess.once('close', (code) => resolveExit(code ?? 1));
  });

  try {
    const [exitCode] = await Promise.all([
      exit,
      pipeline(dumpProcess.stdout, createWriteStream(filePath, { flags: 'wx', mode: 0o600 })),
    ]);
    if (exitCode !== 0) {
      throw new Error(`pg_dump terminó con código ${exitCode}: ${stderr.trim()}`);
    }
  } catch (error) {
    if (dumpProcess.exitCode === null && dumpProcess.pid) dumpProcess.kill();
    await exit.catch(() => undefined);
    throw error;
  }
}

async function removePartialBackup(filePath: string) {
  try {
    await unlink(filePath);
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') return;
    throw error;
  }
}

function getManagedBackupPath(filePath: string) {
  const root = resolve(env.backupDirectory);
  const candidate = resolve(filePath);
  const relativePath = relative(root, candidate);
  if (!relativePath || relativePath.startsWith(`..${sep}`) || relativePath === '..' || dirname(candidate) !== root) {
    return null;
  }
  return candidate;
}

async function fileExists(filePath: string) {
  const managedPath = getManagedBackupPath(filePath);
  if (!managedPath) return false;
  try {
    const file = await lstat(managedPath);
    return file.isFile() && !file.isSymbolicLink();
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

export async function listBackups(query: BackupListQuery) {
  const [totalRecord] = await db.select({ total: count() }).from(respaldos);
  const records = await db
    .select({
      id: respaldos.id,
      fechaHora: respaldos.fechaHora,
      tamano: respaldos.tamano,
      estado: respaldos.estado,
      ruta: respaldos.ruta,
    })
    .from(respaldos)
    .orderBy(desc(respaldos.fechaHora), desc(respaldos.id))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize);
  const total = totalRecord?.total ?? 0;

  return {
    records: await Promise.all(records.map(async (record) => ({
      id: record.id,
      fechaHora: record.fechaHora,
      tamano: record.tamano,
      estado: record.estado,
      nombreArchivo: basename(record.ruta),
      disponible: record.estado === 'ok' && await fileExists(record.ruta),
    }))),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
    schedule: {
      time: env.backupScheduleTime,
      timeZone: env.backupTimeZone,
    },
  };
}

export async function createBackup(actorId: number | null) {
  const lockClient = await pool.connect();
  let lockResult;
  try {
    lockResult = await lockClient.query<{ acquired: boolean }>(
      'SELECT pg_try_advisory_lock($1) AS acquired',
      [backupLockId],
    );
  } catch (error) {
    lockClient.release();
    throw error;
  }
  if (!lockResult.rows[0]?.acquired) {
    lockClient.release();
    throw new BackupServiceError('Ya hay un respaldo en proceso.', 409);
  }

  const filename = `nettplus_${new Date().toISOString().replace(/[-:.]/g, '').replace('T', '_').replace('Z', '')}_${randomUUID().slice(0, 8)}.dump`;
  const filePath = resolve(env.backupDirectory, filename);

  try {
    await mkdir(env.backupDirectory, { recursive: true, mode: 0o700 });
    await runPgDump(filePath);
    const fileInfo = await lstat(filePath);
    if (fileInfo.size === 0) throw new Error('pg_dump generó un archivo vacío.');
    const size = formatBytes(fileInfo.size);

    const backup = await db.transaction(async (tx) => {
      const [created] = await tx.insert(respaldos).values({
        fechaHora: new Date(),
        tamano: size,
        estado: 'ok',
        ruta: filePath,
      }).returning({
        id: respaldos.id,
        fechaHora: respaldos.fechaHora,
        tamano: respaldos.tamano,
        estado: respaldos.estado,
      });

      await tx.insert(auditoria).values({
        usuarioId: actorId,
        accion: 'crear_respaldo',
        detalle: `Respaldo de base de datos creado (${size}).`,
        valorAnterior: null,
        valorNuevo: { respaldoId: created.id, tamano: size, origen: actorId === null ? 'programado' : 'manual' },
      });
      return created;
    });

    return { ...backup, nombreArchivo: filename, disponible: true };
  } catch (error) {
    try {
      await removePartialBackup(filePath);
    } catch (cleanupError) {
      console.error('No se pudo retirar el archivo parcial del respaldo.', cleanupError);
    }
    console.error('Falló la creación del respaldo de PostgreSQL.', error);
    try {
      await db.transaction(async (tx) => {
        const [failed] = await tx.insert(respaldos).values({
          fechaHora: new Date(),
          tamano: '0 B',
          estado: 'fallido',
          ruta: filePath,
        }).returning({ id: respaldos.id });
        await tx.insert(auditoria).values({
          usuarioId: actorId,
          accion: 'fallo_respaldo',
          detalle: 'No se pudo completar el respaldo de la base de datos.',
          valorAnterior: null,
          valorNuevo: { respaldoId: failed.id, origen: actorId === null ? 'programado' : 'manual' },
        });
      });
    } catch (recordError) {
      console.error('No se pudo registrar el fallo del respaldo.', recordError);
    }
    if (error instanceof BackupServiceError) throw error;
    throw new BackupServiceError('No se pudo crear el respaldo. Revise la instalación de pg_dump y la configuración.', 503);
  } finally {
    try {
      await lockClient.query('SELECT pg_advisory_unlock($1)', [backupLockId]);
    } finally {
      lockClient.release();
    }
  }
}

export async function getBackupDownload(backupId: number) {
  const [backup] = await db
    .select({ ruta: respaldos.ruta, estado: respaldos.estado })
    .from(respaldos)
    .where(eq(respaldos.id, backupId))
    .limit(1);
  if (!backup || backup.estado !== 'ok') return null;
  const filePath = getManagedBackupPath(backup.ruta);
  if (!filePath || !await fileExists(filePath)) return null;
  return { filePath, filename: basename(filePath) };
}

export function startDailyBackupScheduler() {
  const [hour, minute] = env.backupScheduleTime.split(':').map(Number);
  schedule(`${minute} ${hour} * * *`, () => {
    void createBackup(null).catch((error: unknown) => {
      console.error('No se pudo completar el respaldo diario programado.', error);
    });
  }, { timezone: env.backupTimeZone });
  console.log(`Respaldo diario programado a las ${env.backupScheduleTime} (${env.backupTimeZone}).`);
}
