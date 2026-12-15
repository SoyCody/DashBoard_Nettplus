import type { NextFunction, Request, Response } from 'express';
import { monthlyReportQuerySchema } from '../validators/monthly-report.schema.js';
import {
  createMonthlyReportPdf,
  createMonthlyReportWorkbook,
  getMonthlyReport,
  listReportDepartments,
} from '../services/monthly-report.service.js';

function parseQuery(req: Request, res: Response) {
  const parsed = monthlyReportQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message ?? 'Parámetros de reporte inválidos.',
    });
    return null;
  }
  return parsed.data;
}

export async function monthlyReportOptionsController(_req: Request, res: Response, next: NextFunction) {
  try {
    return res.status(200).json({ departments: await listReportDepartments() });
  } catch (error) {
    return next(error);
  }
}

export async function monthlyReportController(req: Request, res: Response, next: NextFunction) {
  const query = parseQuery(req, res);
  if (!query) return;
  try {
    return res.status(200).json(await getMonthlyReport(query));
  } catch (error) {
    return next(error);
  }
}

export async function monthlyReportExcelController(req: Request, res: Response, next: NextFunction) {
  const query = parseQuery(req, res);
  if (!query) return;
  try {
    const report = await getMonthlyReport(query);
    const buffer = await createMonthlyReportWorkbook(report);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="nettplus_reporte_${report.periodo}.xlsx"`);
    return res.status(200).send(buffer);
  } catch (error) {
    return next(error);
  }
}

export async function monthlyReportPdfController(req: Request, res: Response, next: NextFunction) {
  const query = parseQuery(req, res);
  if (!query) return;
  try {
    const report = await getMonthlyReport(query);
    const buffer = await createMonthlyReportPdf(report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="nettplus_reporte_${report.periodo}.pdf"`);
    return res.status(200).send(buffer);
  } catch (error) {
    return next(error);
  }
}
