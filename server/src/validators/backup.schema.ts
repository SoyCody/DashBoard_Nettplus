import { z } from 'zod';
import { paginationSchema, positiveIdSchema } from './pagination.schema.js';

export const backupListSchema = paginationSchema;
export const backupIdSchema = positiveIdSchema;
