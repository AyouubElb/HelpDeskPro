import { z } from 'zod';

export const chartQuery = z.object({
  days: z.enum(['7', '30']).default('7').transform(Number),
});
