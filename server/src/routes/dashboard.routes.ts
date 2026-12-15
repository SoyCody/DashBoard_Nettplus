import { Router } from 'express';
import {
  dashboardCollaboratorController,
  dashboardController,
  dashboardExportController,
  dashboardOptionsController,
} from '../controllers/dashboard.controller.js';
import { authRequired } from '../middlewares/auth.middleware.js';
import { requirePermission, requireRole } from '../middlewares/role.middleware.js';

export const dashboardRouter = Router();

dashboardRouter.use(
  ['/dashboard', '/dashboard/*'],
  authRequired,
  requireRole('asistente_rrhh', 'jefe_rrhh', 'administrador'),
);
dashboardRouter.get('/dashboard/options', requirePermission('dashboard', 'ver'), dashboardOptionsController);
dashboardRouter.get('/dashboard/export.xlsx', requirePermission('dashboard', 'exportar'), dashboardExportController);
dashboardRouter.get('/dashboard/collaborators/:collaboratorId', requirePermission('dashboard', 'ver'), dashboardCollaboratorController);
dashboardRouter.get('/dashboard', requirePermission('dashboard', 'ver'), dashboardController);
