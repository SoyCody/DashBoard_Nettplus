import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { and, eq, gte, lt, sql } from 'drizzle-orm';
import { db } from '../config/db.js';
import { asistenciaDiaria, colaboradores, departamentos } from '../db/schema.js';
import type { MonthlyReportQuery } from '../validators/monthly-report.schema.js';

export type MonthlyReportRow = {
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

export type MonthlyReport = {
  periodo: string;
  generadoEn: Date;
  departamento: string;
  summary: Omit<MonthlyReportRow, 'colaboradorId' | 'codigo' | 'colaborador' | 'departamento'> & {
    colaboradores: number;
  };
  records: MonthlyReportRow[];
};

export async function listReportDepartments() {
  return db.select({ id: departamentos.id, nombre: departamentos.nombre })
    .from(departamentos)
    .orderBy(departamentos.nombre);
}

export async function getMonthlyReport(query: MonthlyReportQuery): Promise<MonthlyReport> {
  const start = new Date(Date.UTC(query.year, query.month - 1, 1));
  const end = new Date(Date.UTC(query.year, query.month, 1));
  const filters = [
    gte(asistenciaDiaria.fecha, start),
    lt(asistenciaDiaria.fecha, end),
  ];
  if (query.departmentId) {
    filters.push(eq(colaboradores.departamentoId, query.departmentId));
  }

  const records = await db
    .select({
      colaboradorId: colaboradores.id,
      codigo: colaboradores.codigo,
      nombres: colaboradores.nombres,
      apellidos: colaboradores.apellidos,
      departamento: departamentos.nombre,
      diasRegistrados: sql<number>`count(*)::int`,
      presentes: sql<number>`count(*) filter (where ${asistenciaDiaria.estado} <> 'ausencia' and (${asistenciaDiaria.horaEntrada} is not null or ${asistenciaDiaria.horaSalida} is not null))::int`,
      puntuales: sql<number>`count(*) filter (where ${asistenciaDiaria.estado} = 'puntual')::int`,
      atrasos: sql<number>`count(*) filter (where ${asistenciaDiaria.estado} in ('atraso', 'tardanza'))::int`,
      ausencias: sql<number>`count(*) filter (where ${asistenciaDiaria.estado} = 'ausencia')::int`,
      novedades: sql<number>`count(*) filter (where ${asistenciaDiaria.estado} = 'novedad' or ${asistenciaDiaria.novedad} is not null)::int`,
      pendientesRevision: sql<number>`count(*) filter (where ${asistenciaDiaria.pendienteRevision})::int`,
      minutosAtraso: sql<number>`coalesce(sum(${asistenciaDiaria.minutosAtraso}), 0)::int`,
    })
    .from(asistenciaDiaria)
    .innerJoin(colaboradores, eq(colaboradores.id, asistenciaDiaria.colaboradorId))
    .innerJoin(departamentos, eq(departamentos.id, colaboradores.departamentoId))
    .where(and(...filters))
    .groupBy(colaboradores.id, departamentos.nombre)
    .orderBy(departamentos.nombre, colaboradores.apellidos, colaboradores.nombres);

  const reportRows: MonthlyReportRow[] = records.map((record) => ({
    colaboradorId: record.colaboradorId,
    codigo: record.codigo,
    colaborador: `${record.nombres} ${record.apellidos}`,
    departamento: record.departamento,
    diasRegistrados: record.diasRegistrados,
    presentes: record.presentes,
    puntuales: record.puntuales,
    atrasos: record.atrasos,
    ausencias: record.ausencias,
    novedades: record.novedades,
    pendientesRevision: record.pendientesRevision,
    minutosAtraso: record.minutosAtraso,
  }));
  const summary = reportRows.reduce(
    (totals, row) => {
      totals.colaboradores += 1;
      totals.diasRegistrados += row.diasRegistrados;
      totals.presentes += row.presentes;
      totals.puntuales += row.puntuales;
      totals.atrasos += row.atrasos;
      totals.ausencias += row.ausencias;
      totals.novedades += row.novedades;
      totals.pendientesRevision += row.pendientesRevision;
      totals.minutosAtraso += row.minutosAtraso;
      return totals;
    },
    {
      colaboradores: 0,
      diasRegistrados: 0,
      presentes: 0,
      puntuales: 0,
      atrasos: 0,
      ausencias: 0,
      novedades: 0,
      pendientesRevision: 0,
      minutosAtraso: 0,
    },
  );
  const selectedDepartment = query.departmentId
    ? await db.select({ nombre: departamentos.nombre })
      .from(departamentos)
      .where(eq(departamentos.id, query.departmentId))
      .limit(1)
    : [];

  return {
    periodo: `${query.year}-${String(query.month).padStart(2, '0')}`,
    generadoEn: new Date(),
    departamento: selectedDepartment[0]?.nombre ?? 'Todos',
    summary,
    records: reportRows,
  };
}

export async function createMonthlyReportWorkbook(report: MonthlyReport) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'NETTPLUS';
  workbook.created = report.generadoEn;
  const sheet = workbook.addWorksheet('Reporte mensual');
  sheet.columns = [
    { key: 'codigo', width: 18 },
    { key: 'colaborador', width: 28 },
    { key: 'departamento', width: 22 },
    { key: 'diasRegistrados', width: 18 },
    { key: 'presentes', width: 14 },
    { key: 'puntuales', width: 14 },
    { key: 'atrasos', width: 14 },
    { key: 'ausencias', width: 14 },
    { key: 'novedades', width: 14 },
    { key: 'pendientesRevision', width: 21 },
    { key: 'minutosAtraso', width: 17 },
  ];
  sheet.addRow([`Reporte mensual de asistencia · ${report.periodo} · ${report.departamento}`]);
  sheet.mergeCells(1, 1, 1, 11);
  sheet.getRow(1).font = { bold: true, size: 15 };
  sheet.getRow(1).height = 25;
  sheet.addRow([
    `Colaboradores: ${report.summary.colaboradores} · Días registrados: ${report.summary.diasRegistrados} · Presentes: ${report.summary.presentes} · Puntuales: ${report.summary.puntuales} · Atrasos: ${report.summary.atrasos} · Ausencias: ${report.summary.ausencias} · Novedades: ${report.summary.novedades} · Pendientes: ${report.summary.pendientesRevision} · Minutos de atraso: ${report.summary.minutosAtraso}`,
  ]);
  sheet.mergeCells(2, 1, 2, 11);
  sheet.addRow([]);
  sheet.addRow([
    'Código',
    'Colaborador',
    'Departamento',
    'Días registrados',
    'Presentes',
    'Puntuales',
    'Atrasos',
    'Ausencias',
    'Novedades',
    'Pendientes revisión',
    'Minutos atraso',
  ]);
  sheet.getRow(4).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF173A63' } };
  sheet.addRows(report.records);
  sheet.views = [{ state: 'frozen', ySplit: 4 }];
  sheet.autoFilter = { from: 'A4', to: 'K4' };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function createMonthlyReportPdf(report: MonthlyReport) {
  return new Promise<Buffer>((resolve, reject) => {
    const document = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 32 });
    const chunks: Buffer[] = [];
    document.on('data', (chunk: Buffer) => chunks.push(chunk));
    document.on('end', () => resolve(Buffer.concat(chunks)));
    document.on('error', reject);

    const writeHeader = () => {
      document.fontSize(18).font('Helvetica-Bold')
        .text(`Reporte mensual de asistencia · ${report.periodo}`, { continued: false });
      document.moveDown(0.3);
      document.fontSize(10).font('Helvetica')
        .text(`Departamento: ${report.departamento}    Generado: ${report.generadoEn.toLocaleString('es-EC')}`);
      document.moveDown(0.5);
      document.font('Helvetica-Bold').fontSize(9)
        .text(
          `Colaboradores: ${report.summary.colaboradores}   Días registrados: ${report.summary.diasRegistrados}   Presentes: ${report.summary.presentes}   Puntuales: ${report.summary.puntuales}   Atrasos: ${report.summary.atrasos}   Ausencias: ${report.summary.ausencias}   Novedades: ${report.summary.novedades}   Minutos atraso: ${report.summary.minutosAtraso}`,
        );
      document.moveDown(0.8);
      document.font('Helvetica-Bold').fontSize(8)
        .text('Código       Colaborador                 Departamento          Días  Pres. Punt. Atrasos Aus. Nov. Rev. Min. atraso');
      document.moveDown(0.4);
      document.font('Helvetica').fontSize(8);
    };

    writeHeader();
    for (const row of report.records) {
      if (document.y > 540) {
        document.addPage();
        writeHeader();
      }
      const line = [
        row.codigo.padEnd(13),
        row.colaborador.slice(0, 27).padEnd(29),
        row.departamento.slice(0, 19).padEnd(21),
        String(row.diasRegistrados).padStart(3),
        String(row.presentes).padStart(5),
        String(row.puntuales).padStart(5),
        String(row.atrasos).padStart(7),
        String(row.ausencias).padStart(4),
        String(row.novedades).padStart(4),
        String(row.pendientesRevision).padStart(4),
        String(row.minutosAtraso).padStart(10),
      ].join(' ');
      document.text(line, { lineBreak: true });
    }
    document.end();
  });
}
