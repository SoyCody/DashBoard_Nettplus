import { z } from 'zod';
import { paginationSchema, positiveIdSchema } from './pagination.schema.js';

const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).refine((value) => {
  const [year, month] = value.split('-').map(Number);
  return year >= 2000 && year <= 2100 && month >= 1 && month <= 12;
}, 'Selecciona un período válido.');

export const dashboardQuerySchema = paginationSchema.extend({
  month: monthSchema,
  departmentId: positiveIdSchema.optional(),
  search: z.string().trim().max(100).default(''),
  sortBy: z.enum(['code', 'name', 'department', 'delays', 'minutes', 'absences', 'punctuality', 'attendance']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const dashboardDetailSchema = z.object({
  month: monthSchema,
});

export const dashboardCollaboratorIdSchema = positiveIdSchema;
