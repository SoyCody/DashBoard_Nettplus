import { Router } from 'express';
import {
  monthlyReportController,
  monthlyReportExcelController,
  monthlyReportOptionsController,
  monthlyReportPdfController,
} from '../controllers/monthly-report.controller.js';
import { authRequired } from '../middlewares/auth.middleware.js';
import { requirePermission, requireRole } from '../middlewares/role.middleware.js';

export const monthlyReportRouter = Router();

monthlyReportRouter.use(
  ['/reports/monthly', '/reports/monthly/*'],
  authRequired,
  requireRole('asistente_rrhh', 'jefe_rrhh', 'administrador'),
);
monthlyReportRouter.get('/reports/monthly/options', requirePermission('reportes_mensual', 'ver'), monthlyReportOptionsController);
monthlyReportRouter.get('/reports/monthly', requirePermission('reportes_mensual', 'ver'), monthlyReportController);
monthlyReportRouter.get('/reports/monthly/export.xlsx', requirePermission('reportes_mensual', 'exportar'), monthlyReportExcelController);
monthlyReportRouter.get('/reports/monthly/export.pdf', requirePermission('reportes_mensual', 'exportar'), monthlyReportPdfController);
