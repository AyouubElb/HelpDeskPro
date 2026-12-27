import { z } from 'zod';

export const listActivityQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

export type ListActivityQuery = z.infer<typeof listActivityQuery>;
