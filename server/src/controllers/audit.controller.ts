import type { NextFunction, Request, Response } from 'express';
import { listAuditEntries, listAuditUsers } from '../services/audit.service.js';
import { auditListSchema } from '../validators/audit.schema.js';

export async function listAuditController(req: Request, res: Response, next: NextFunction) {
  const parsed = auditListSchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message ?? 'Filtros de auditoría inválidos.',
    });
  }
  try {
    return res.status(200).json(await listAuditEntries(parsed.data));
  } catch (error) {
    return next(error);
  }
}

export async function listAuditUsersController(_req: Request, res: Response, next: NextFunction) {
  try {
    return res.status(200).json({ users: await listAuditUsers() });
  } catch (error) {
    return next(error);
  }
}
