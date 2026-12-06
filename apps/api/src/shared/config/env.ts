import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  WEB_ORIGIN: z
    .url()
    .refine(
      (value) => value.startsWith('http://') || value.startsWith('https://'),
      'WEB_ORIGIN must use http:// or https://',
    )
    .transform((value) => value.replace(/\/+$/, '')),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .refine(
      (value) => value.startsWith('postgresql://') || value.startsWith('postgres://'),
      'DATABASE_URL must be a PostgreSQL connection string',
    ),
});

function loadEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formattedIssues = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'env',
      message: issue.message,
    }));
    console.error('Invalid environment configuration:', JSON.stringify(formattedIssues, null, 2));
    process.exit(1);
  }
  return Object.freeze(parsed.data);
}

export type AppEnv = z.infer<typeof envSchema>;
export const env: Readonly<AppEnv> = loadEnv();
