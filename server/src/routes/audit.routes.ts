import { Router } from 'express';
import { listAuditController, listAuditUsersController } from '../controllers/audit.controller.js';
import { authRequired } from '../middlewares/auth.middleware.js';
import { requirePermission, requireRole } from '../middlewares/role.middleware.js';

export const auditRouter = Router();

auditRouter.use(
  ['/audit', '/audit/*'],
  authRequired,
  requireRole('administrador'),
);
auditRouter.get('/audit/options', requirePermission('auditoria', 'ver'), listAuditUsersController);
auditRouter.get('/audit', requirePermission('auditoria', 'ver'), listAuditController);
