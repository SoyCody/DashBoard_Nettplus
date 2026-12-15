import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import {
  BackupServiceError,
  createBackup,
  getBackupDownload,
  listBackups,
} from '../services/backup.service.js';
import { backupIdSchema, backupListSchema } from '../validators/backup.schema.js';

export async function listBackupsController(req: Request, res: Response, next: NextFunction) {
  const parsed = backupListSchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message ?? 'Consulta de respaldos inválida.',
    });
  }
  try {
    return res.status(200).json(await listBackups(parsed.data));
  } catch (error) {
    return next(error);
  }
}

export async function createBackupController(req: Request, res: Response, next: NextFunction) {
  const actorId = (req as AuthenticatedRequest).user?.id;
  if (!actorId) return res.status(401).json({ message: 'No autenticado.' });
  try {
    return res.status(201).json({ backup: await createBackup(actorId) });
  } catch (error) {
    if (error instanceof BackupServiceError) {
      return res.status(error.status).json({ message: error.message });
    }
    return next(error);
  }
}

export async function downloadBackupController(req: Request, res: Response, next: NextFunction) {
  const parsedId = backupIdSchema.safeParse(req.params.backupId);
  if (!parsedId.success) {
    return res.status(400).json({ message: 'Identificador de respaldo inválido.' });
  }
  try {
    const backup = await getBackupDownload(parsedId.data);
    if (!backup) return res.status(404).json({ message: 'El archivo del respaldo no está disponible.' });
    return res.download(backup.filePath, backup.filename, (error) => {
      if (error) next(error);
    });
  } catch (error) {
    return next(error);
  }
}
