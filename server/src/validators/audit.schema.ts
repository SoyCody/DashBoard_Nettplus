import { z } from 'zod';
import { paginationSchema } from './pagination.schema.js';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}, 'La fecha no es válida.');

export const auditListSchema = paginationSchema.extend({
  dateFrom: isoDate.optional(),
  dateTo: isoDate.optional(),
  userId: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(100).default(''),
}).superRefine((value, ctx) => {
  if (value.dateFrom && value.dateTo && value.dateFrom > value.dateTo) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['dateTo'],
      message: 'La fecha final no puede ser anterior a la fecha inicial.',
    });
  }
});
