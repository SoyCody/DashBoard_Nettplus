import { and, count, desc, eq, gte, ilike, lt, or } from 'drizzle-orm';
import { db } from '../config/db.js';
import { auditoria, usuarios } from '../db/schema.js';
import type { z } from 'zod';
import type { auditListSchema } from '../validators/audit.schema.js';

export type AuditListQuery = z.infer<typeof auditListSchema>;

function nextUtcDay(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1));
}

export async function listAuditEntries(query: AuditListQuery) {
  const filters = [];
  if (query.dateFrom) {
    const [year, month, day] = query.dateFrom.split('-').map(Number);
    filters.push(gte(auditoria.fechaHora, new Date(Date.UTC(year, month - 1, day))));
  }
  if (query.dateTo) {
    filters.push(lt(auditoria.fechaHora, nextUtcDay(query.dateTo)));
  }
  if (query.userId) {
    filters.push(eq(auditoria.usuarioId, query.userId));
  }
  if (query.search) {
    const pattern = `%${query.search}%`;
    filters.push(or(ilike(auditoria.accion, pattern), ilike(auditoria.detalle, pattern)));
  }

  const where = filters.length > 0 ? and(...filters) : undefined;
  const [totalRecord] = await db
    .select({ total: count() })
    .from(auditoria)
    .leftJoin(usuarios, eq(usuarios.id, auditoria.usuarioId))
    .where(where);

  const records = await db
    .select({
      id: auditoria.id,
      fechaHora: auditoria.fechaHora,
      accion: auditoria.accion,
      detalle: auditoria.detalle,
      valorAnterior: auditoria.valorAnterior,
      valorNuevo: auditoria.valorNuevo,
      usuarioId: auditoria.usuarioId,
      usuario: usuarios.usuario,
      nombres: usuarios.nombres,
      apellidos: usuarios.apellidos,
    })
    .from(auditoria)
    .leftJoin(usuarios, eq(usuarios.id, auditoria.usuarioId))
    .where(where)
    .orderBy(desc(auditoria.fechaHora), desc(auditoria.id))
    .limit(query.pageSize)
    .offset((query.page - 1) * query.pageSize);

  const total = totalRecord?.total ?? 0;
  return {
    records: records.map((record) => ({
      id: record.id,
      fechaHora: record.fechaHora,
      accion: record.accion,
      detalle: record.detalle,
      valorAnterior: record.valorAnterior,
      valorNuevo: record.valorNuevo,
      usuarioId: record.usuarioId,
      usuarioNombre: record.usuario
        ? `${record.nombres ?? ''} ${record.apellidos ?? ''}`.trim()
        : 'Sistema',
    })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function listAuditUsers() {
  return db
    .select({
      id: usuarios.id,
      usuario: usuarios.usuario,
      nombres: usuarios.nombres,
      apellidos: usuarios.apellidos,
    })
    .from(usuarios)
    .orderBy(usuarios.apellidos, usuarios.nombres);
}
