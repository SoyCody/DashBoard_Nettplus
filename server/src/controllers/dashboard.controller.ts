import type { NextFunction, Request, Response } from 'express';
import {
  createDashboardWorkbook,
  getDashboard,
  getDashboardCollaboratorDetails,
  getDashboardOptions,
} from '../services/dashboard.service.js';
import {
  dashboardCollaboratorIdSchema,
  dashboardDetailSchema,
  dashboardQuerySchema,
} from '../validators/dashboard.schema.js';

export async function dashboardOptionsController(_req: Request, res: Response, next: NextFunction) {
  try {
    return res.status(200).json(await getDashboardOptions());
  } catch (error) {
    return next(error);
  }
}

function parseDashboardQuery(req: Request, res: Response) {
  const parsed = dashboardQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      message: parsed.error.issues[0]?.message ?? 'Filtros del dashboard inválidos.',
    });
    return null;
  }
  return parsed.data;
}

export async function dashboardController(req: Request, res: Response, next: NextFunction) {
  const query = parseDashboardQuery(req, res);
  if (!query) return;
  try {
    return res.status(200).json(await getDashboard(query));
  } catch (error) {
    return next(error);
  }
}

export async function dashboardCollaboratorController(req: Request, res: Response, next: NextFunction) {
  const collaboratorId = dashboardCollaboratorIdSchema.safeParse(req.params.collaboratorId);
  const query = dashboardDetailSchema.safeParse(req.query);
  if (!collaboratorId.success) {
    return res.status(400).json({ message: 'Identificador de colaborador inválido.' });
  }
  if (!query.success) {
    return res.status(400).json({
      message: query.error.issues[0]?.message ?? 'Período inválido.',
    });
  }
  try {
    const details = await getDashboardCollaboratorDetails(collaboratorId.data, query.data.month);
    if (!details) return res.status(404).json({ message: 'Colaborador no encontrado.' });
    return res.status(200).json(details);
  } catch (error) {
    return next(error);
  }
}

export async function dashboardExportController(req: Request, res: Response, next: NextFunction) {
  const query = parseDashboardQuery(req, res);
  if (!query) return;
  try {
    const workbook = await createDashboardWorkbook(query);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="nettplus_indicadores_${query.month}.xlsx"`);
    return res.status(200).send(workbook);
  } catch (error) {
    return next(error);
  }
}
