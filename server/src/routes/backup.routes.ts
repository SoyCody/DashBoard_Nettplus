import { Router } from 'express';
import {
  createBackupController,
  downloadBackupController,
  listBackupsController,
} from '../controllers/backup.controller.js';
import { authRequired } from '../middlewares/auth.middleware.js';
import { requirePermission, requireRole } from '../middlewares/role.middleware.js';

export const backupRouter = Router();

backupRouter.use(
  ['/backups', '/backups/*'],
  authRequired,
  requireRole('administrador'),
);
backupRouter.get('/backups', requirePermission('respaldos', 'ver'), listBackupsController);
backupRouter.post('/backups', requirePermission('respaldos', 'crear'), createBackupController);
backupRouter.get('/backups/:backupId/download', requirePermission('respaldos', 'exportar'), downloadBackupController);
