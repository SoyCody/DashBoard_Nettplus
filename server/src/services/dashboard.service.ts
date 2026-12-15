import ExcelJS from 'exceljs';
import { and, count, desc, eq, gte, ilike, lt, or, sql } from 'drizzle-orm';
import { db } from '../config/db.js';
import { asistenciaDiaria, colaboradores, departamentos, turnos } from '../db/schema.js';
import type { z } from 'zod';
import type { dashboardQuerySchema } from '../validators/dashboard.schema.js';

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;

function currentMonth() {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

function periodBounds(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  return {
    start: new Date(Date.UTC(year, monthNumber - 1, 1)),
    end: new Date(Date.UTC(year, monthNumber, 1)),
  };
}

function buildFilters(query: DashboardQuery) {
  const { start, end } = periodBounds(query.month);
  const filters = [
    gte(asistenciaDiaria.fecha, start),
    lt(asistenciaDiaria.fecha, end),
  ];
  if (query.departmentId) filters.push(eq(colaboradores.departamentoId, query.departmentId));
  if (query.search) {
    const pattern = `%${query.search}%`;
    const searchFilter = or(
      ilike(colaboradores.codigo, pattern),
      ilike(colaboradores.nombres, pattern),
      ilike(colaboradores.apellidos, pattern),
      ilike(departamentos.nombre, pattern),
    );
    if (searchFilter) filters.push(searchFilter);
  }
  return and(...filters);
}

export async function getDashboardOptions() {
  const monthExpression = sql<string>`to_char(${asistenciaDiaria.fecha} at time zone 'UTC', 'YYYY-MM')`;
  const [departmentRows, monthRows] = await Promise.all([
    db.select({ id: departamentos.id, nombre: departamentos.nombre })
      .from(departamentos)
      .orderBy(departamentos.nombre),
    db.select({ month: monthExpression })
      .from(asistenciaDiaria)
      .groupBy(monthExpression)
      .orderBy(desc(monthExpression)),
  ]);
  const recordedMonths = monthRows.map(({ month }) => month);
  const months = [...new Set([currentMonth(), ...recordedMonths])].sort((left, right) => right.localeCompare(left));
  return {
    departments: departmentRows,
    periods: months.map((month) => ({ month, hasRecords: recordedMonths.includes(month) })),
    defaultMonth: recordedMonths[0] ?? currentMonth(),
  };
}

const isPresent = sql`(${asistenciaDiaria.estado} <> 'ausencia' and (${asistenciaDiaria.horaEntrada} is not null or ${asistenciaDiaria.horaSalida} is not null))`;
const isLate = sql`(${asistenciaDiaria.estado} in ('atraso', 'tardanza'))`;

const attendancePercentage = sql<number>`coalesce(count(*) filter (where ${isPresent}) * 100.0 / nullif(count(*), 0), 0)::float8`;
const punctualityPercentage = sql<number>`coalesce(count(*) filter (where ${asistenciaDiaria.estado} = 'puntual') * 100.0 / nullif(count(*) filter (where ${isPresent}), 0), 0)::float8`;

type DashboardCollaborator = {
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

async function getCollaboratorRows(query: DashboardQuery) {
  return db
    .select({
      colaboradorId: colaboradores.id,
      codigo: colaboradores.codigo,
      nombre: sql<string>`concat(${colaboradores.nombres}, ' ', ${colaboradores.apellidos})`,
      departamento: departamentos.nombre,
      registros: count(),
      atrasos: sql<number>`count(*) filter (where ${isLate})::int`,
      minutosAtraso: sql<number>`coalesce(sum(${asistenciaDiaria.minutosAtraso}), 0)::int`,
      ausencias: sql<number>`count(*) filter (where ${asistenciaDiaria.estado} = 'ausencia')::int`,
      puntualidad: punctualityPercentage,
      asistencia: attendancePercentage,
    })
    .from(asistenciaDiaria)
    .innerJoin(colaboradores, eq(colaboradores.id, asistenciaDiaria.colaboradorId))
    .innerJoin(departamentos, eq(departamentos.id, colaboradores.departamentoId))
    .where(buildFilters(query))
    .groupBy(colaboradores.id, colaboradores.codigo, colaboradores.nombres, colaboradores.apellidos, departamentos.nombre);
}

function sortCollaborators(rows: DashboardCollaborator[], query: DashboardQuery) {
  const valueFor = (row: DashboardCollaborator) => {
    switch (query.sortBy) {
      case 'code': return row.codigo;
      case 'name': return row.nombre;
      case 'department': return row.departamento;
      case 'delays': return row.atrasos;
      case 'minutes': return row.minutosAtraso;
      case 'absences': return row.ausencias;
      case 'punctuality': return row.puntualidad;
      case 'attendance': return row.asistencia;
    }
  };
  const multiplier = query.sortOrder === 'asc' ? 1 : -1;
  return [...rows].sort((left, right) => {
    const leftValue = valueFor(left);
    const rightValue = valueFor(right);
    const comparison = typeof leftValue === 'string' && typeof rightValue === 'string'
      ? leftValue.localeCompare(rightValue, 'es')
      : Number(leftValue) - Number(rightValue);
    return comparison * multiplier || left.codigo.localeCompare(right.codigo, 'es');
  });
}

export async function getDashboard(query: DashboardQuery) {
  const where = buildFilters(query);
  const [summaryRows, dailyRows, departmentRows, statusRows, collaboratorRows] = await Promise.all([
    db.select({
      registros: count(),
      colaboradores: sql<number>`count(distinct ${colaboradores.id})::int`,
      presentes: sql<number>`count(*) filter (where ${isPresent})::int`,
      puntuales: sql<number>`count(*) filter (where ${asistenciaDiaria.estado} = 'puntual')::int`,
      atrasos: sql<number>`count(*) filter (where ${isLate})::int`,
      ausencias: sql<number>`count(*) filter (where ${asistenciaDiaria.estado} = 'ausencia')::int`,
      novedades: sql<number>`count(*) filter (where ${asistenciaDiaria.estado} = 'novedad' or ${asistenciaDiaria.novedad} is not null)::int`,
      minutosAtraso: sql<number>`coalesce(sum(${asistenciaDiaria.minutosAtraso}), 0)::int`,
      registrosConMinutosAtraso: sql<number>`count(*) filter (where ${asistenciaDiaria.minutosAtraso} > 0)::int`,
      asistenciaPorcentaje: attendancePercentage,
      puntualidadPorcentaje: punctualityPercentage,
    })
      .from(asistenciaDiaria)
      .innerJoin(colaboradores, eq(colaboradores.id, asistenciaDiaria.colaboradorId))
      .innerJoin(departamentos, eq(departamentos.id, colaboradores.departamentoId))
      .where(where),
    db.select({
      fecha: sql<string>`to_char(${asistenciaDiaria.fecha} at time zone 'UTC', 'YYYY-MM-DD')`,
      registros: count(),
      presentes: sql<number>`count(*) filter (where ${isPresent})::int`,
    })
      .from(asistenciaDiaria)
      .innerJoin(colaboradores, eq(colaboradores.id, asistenciaDiaria.colaboradorId))
      .innerJoin(departamentos, eq(departamentos.id, colaboradores.departamentoId))
      .where(where)
      .groupBy(sql`to_char(${asistenciaDiaria.fecha} at time zone 'UTC', 'YYYY-MM-DD')`)
      .orderBy(sql`to_char(${asistenciaDiaria.fecha} at time zone 'UTC', 'YYYY-MM-DD')`),
    db.select({
      departamento: departamentos.nombre,
      atrasos: sql<number>`count(*) filter (where ${isLate})::int`,
    })
      .from(asistenciaDiaria)
      .innerJoin(colaboradores, eq(colaboradores.id, asistenciaDiaria.colaboradorId))
      .innerJoin(departamentos, eq(departamentos.id, colaboradores.departamentoId))
      .where(where)
      .groupBy(departamentos.id, departamentos.nombre),
    db.select({ estado: asistenciaDiaria.estado, registros: count() })
      .from(asistenciaDiaria)
      .innerJoin(colaboradores, eq(colaboradores.id, asistenciaDiaria.colaboradorId))
      .innerJoin(departamentos, eq(departamentos.id, colaboradores.departamentoId))
      .where(where)
      .groupBy(asistenciaDiaria.estado),
    getCollaboratorRows(query),
  ]);

  const [summary] = summaryRows;
  const totalDelays = departmentRows.reduce((total, row) => total + row.atrasos, 0);
  const delayColors = ['bg-nettplus-royal', 'bg-nettplus-navy', 'bg-nettplus-blue', 'bg-[#3D55BF]', 'bg-nettplus-deep'];
  const delaysByDepartment = departmentRows
    .filter((row) => row.atrasos > 0)
    .sort((left, right) => right.atrasos - left.atrasos || left.departamento.localeCompare(right.departamento, 'es'))
    .map((row, index) => ({
      ...row,
      porcentaje: totalDelays > 0 ? Math.round((row.atrasos / totalDelays) * 100) : 0,
      color: delayColors[index % delayColors.length],
    }));

  const statusLabels: Record<string, string> = {
    puntual: 'Puntuales',
    atraso: 'Atrasos',
    tardanza: 'Tardanzas',
    ausencia: 'Ausencias',
    novedad: 'Novedades',
  };
  const statusColors: Record<string, string> = {
    puntual: '#0033D3',
    atraso: '#B9F612',
    tardanza: '#3D55BF',
    ausencia: '#E11D48',
    novedad: '#0A2A8F',
  };
  const markingDistribution = statusRows
    .map((row) => ({
      estado: row.estado,
      label: statusLabels[row.estado] ?? 'Otros',
      registros: row.registros,
      color: statusColors[row.estado] ?? '#64748B',
    }))
    .sort((left, right) => right.registros - left.registros);

  const sortedCollaborators = sortCollaborators(collaboratorRows, query);
  const totalCollaborators = sortedCollaborators.length;
  const offset = (query.page - 1) * query.pageSize;
  const records = sortedCollaborators.slice(offset, offset + query.pageSize);
  return {
    month: query.month,
    summary: {
      ...summary,
      promedioMinutosAtraso: summary.registrosConMinutosAtraso > 0
        ? Number((summary.minutosAtraso / summary.registrosConMinutosAtraso).toFixed(1))
        : 0,
    },
    attendanceTrend: dailyRows.map((row) => ({
      ...row,
      porcentaje: row.registros > 0 ? Number(((row.presentes / row.registros) * 100).toFixed(1)) : 0,
    })),
    delaysByDepartment,
    markingDistribution,
    collaborators: records,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total: totalCollaborators,
      totalPages: Math.ceil(totalCollaborators / query.pageSize),
    },
  };
}

export async function getDashboardCollaboratorDetails(collaboratorId: number, month: string) {
  const [person] = await db
    .select({
      id: colaboradores.id,
      codigo: colaboradores.codigo,
      nombre: sql<string>`concat(${colaboradores.nombres}, ' ', ${colaboradores.apellidos})`,
      departamento: departamentos.nombre,
      turno: turnos.nombre,
    })
    .from(colaboradores)
    .innerJoin(departamentos, eq(departamentos.id, colaboradores.departamentoId))
    .innerJoin(turnos, eq(turnos.id, colaboradores.turnoId))
    .where(eq(colaboradores.id, collaboratorId))
    .limit(1);
  if (!person) return null;

  const { start, end } = periodBounds(month);
  const records = await db
    .select({
      fecha: asistenciaDiaria.fecha,
      horaEntrada: asistenciaDiaria.horaEntrada,
      horaSalida: asistenciaDiaria.horaSalida,
      minutosAtraso: asistenciaDiaria.minutosAtraso,
      estado: asistenciaDiaria.estado,
      novedad: asistenciaDiaria.novedad,
      pendienteRevision: asistenciaDiaria.pendienteRevision,
    })
    .from(asistenciaDiaria)
    .where(and(
      eq(asistenciaDiaria.colaboradorId, collaboratorId),
      gte(asistenciaDiaria.fecha, start),
      lt(asistenciaDiaria.fecha, end),
    ))
    .orderBy(asistenciaDiaria.fecha);
  return { collaborator: person, records };
}

export async function createDashboardWorkbook(query: DashboardQuery) {
  const rows = sortCollaborators(await getCollaboratorRows(query), query);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'NETTPLUS';
  const sheet = workbook.addWorksheet('Indicadores');
  sheet.columns = [
    { header: 'Código', key: 'codigo', width: 18 },
    { header: 'Colaborador', key: 'nombre', width: 32 },
    { header: 'Departamento', key: 'departamento', width: 26 },
    { header: 'Registros', key: 'registros', width: 14 },
    { header: 'Atrasos', key: 'atrasos', width: 14 },
    { header: 'Minutos de atraso', key: 'minutosAtraso', width: 20 },
    { header: 'Ausencias', key: 'ausencias', width: 14 },
    { header: '% Puntualidad', key: 'puntualidad', width: 18 },
    { header: '% Asistencia', key: 'asistencia', width: 18 },
  ];
  sheet.addRows(rows);
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0A2A8F' } };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
