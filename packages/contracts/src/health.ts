import { z } from 'zod';

export const HealthCheckResponseSchema = z.object({
  status: z.enum(['ok', 'error']),
  service: z.string(),
  database: z.enum(['connected', 'disconnected']),
});

export type HealthCheckResponse = z.infer<typeof HealthCheckResponseSchema>;
