import 'dotenv/config';
import { z } from 'zod';

const optionalNonEmptyString = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z.string().min(1).optional(),
);

const optionalHttpUrl = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z
    .url()
    .refine(
      (value) => value.startsWith('http://') || value.startsWith('https://'),
      'Must use http:// or https://',
    )
    .transform((value) => value.replace(/\/+$/, ''))
    .optional(),
);

const optionalEmail = z.preprocess((val) => {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  return trimmed === '' ? undefined : trimmed;
}, z.email().optional());

const optionalSmtpPassword = z.preprocess((val) => {
  if (typeof val !== 'string') return undefined;
  const cleaned = val.replace(/\s+/g, '');
  return cleaned === '' ? undefined : cleaned;
}, z.string().min(1).optional());

const trustProxySchema = z
  .string()
  .optional()
  .default('false')
  .transform((raw): boolean | number | string => {
    const trimmed = raw.trim();
    if (trimmed === '' || trimmed.toLowerCase() === 'false' || trimmed === '0') {
      return false;
    }
    if (trimmed.toLowerCase() === 'true') {
      return true;
    }
    if (/^\d+$/.test(trimmed)) {
      return Number.parseInt(trimmed, 10);
    }
    return trimmed;
  });

const R2_ENV_KEYS = [
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'R2_PUBLIC_BASE_URL',
] as const;

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    TRUST_PROXY: trustProxySchema,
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
    REDIS_URL: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val?.toString().trim()),
      z
        .string()
        .refine(
          (value) => value.startsWith('redis://') || value.startsWith('rediss://'),
          'REDIS_URL must start with redis:// or rediss://',
        )
        .optional(),
    ),
    SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    SESSION_COOKIE_NAME: z.string().min(1).default('tara_session'),
    MAINTENANCE_INTERVAL_MINUTES: z.coerce.number().int().min(0).max(1440).default(360),
    R2_ACCOUNT_ID: optionalNonEmptyString,
    R2_ACCESS_KEY_ID: optionalNonEmptyString,
    R2_SECRET_ACCESS_KEY: optionalNonEmptyString,
    R2_BUCKET_NAME: optionalNonEmptyString,
    R2_PUBLIC_BASE_URL: optionalHttpUrl,
    SMTP_HOST: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.string().min(1).default('smtp.gmail.com'),
    ),
    SMTP_PORT: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.coerce.number().int().min(1).max(65535).default(465),
    ),
    SMTP_USER: optionalEmail,
    SMTP_APP_PASSWORD: optionalSmtpPassword,
    CONTACT_NOTIFY_EMAIL: optionalEmail,
    LLM_PROVIDER: z.enum(['gemini', 'openai', 'hybrid']).default('gemini'),
    GEMINI_API_KEY: optionalNonEmptyString,
    GEMINI_MODEL_FAST: z.string().trim().min(1).default('gemini-3.5-flash-lite'),
    GEMINI_MODEL_PRIMARY: z.string().trim().min(1).default('gemini-3.8-flash'),
    GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(25_000),
    OPENAI_API_KEY: optionalNonEmptyString,
    OPENAI_MODEL_FAST: z.string().trim().min(1).default('gpt-6-luna'),
    OPENAI_MODEL_PRIMARY: z.string().trim().min(1).default('gpt-6.1-terra'),
    OPENAI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120_000).default(80_000),
    // Not validated as a URL: a mistyped DSN should disable error tracking, not stop the API.
    SENTRY_DSN: optionalNonEmptyString,
    TARA_API_IMAGE: optionalNonEmptyString,
    // Not validated as a URL either: LLM tracing is optional, so a bad value only loses traces.
    LANGFUSE_BASE_URL: z
      .string()
      .optional()
      .transform((value) => value?.trim().replace(/\/+$/, '') || 'https://cloud.langfuse.com'),
    LANGFUSE_SECRET_KEY: optionalNonEmptyString,
    LANGFUSE_PROJECT_ID: optionalNonEmptyString,
    E2E_MOCK_LLM: z
      .preprocess(
        (val) => val === '1' || val === 'true' || val === true,
        z.boolean(),
      )
      .default(false),
  })
  .superRefine((data, ctx) => {
    const providedCount = R2_ENV_KEYS.filter((key) => Boolean(data[key])).length;
    if (providedCount > 0 && providedCount < R2_ENV_KEYS.length) {
      for (const key of R2_ENV_KEYS) {
        if (!data[key]) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} is required when Cloudflare R2 is partially configured (all 5 R2_* variables must be set together).`,
          });
        }
      }
    }

    if (Boolean(data.SMTP_USER) !== Boolean(data.SMTP_APP_PASSWORD)) {
      const missingKey = data.SMTP_USER ? 'SMTP_APP_PASSWORD' : 'SMTP_USER';
      ctx.addIssue({
        code: 'custom',
        path: [missingKey],
        message: `${missingKey} is required when SMTP is partially configured (both SMTP_USER and SMTP_APP_PASSWORD must be set together).`,
      });
    }

    if (data.NODE_ENV === 'production' && data.E2E_MOCK_LLM) {
      ctx.addIssue({
        code: 'custom',
        path: ['E2E_MOCK_LLM'],
        message: 'E2E_MOCK_LLM cannot be enabled when NODE_ENV=production.',
      });
    }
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

export function isR2Configured(config: Readonly<AppEnv> = env): boolean {
  return Boolean(
    config.R2_ACCOUNT_ID &&
      config.R2_ACCESS_KEY_ID &&
      config.R2_SECRET_ACCESS_KEY &&
      config.R2_BUCKET_NAME &&
      config.R2_PUBLIC_BASE_URL,
  );
}

export function isMailConfigured(config: Readonly<AppEnv> = env): boolean {
  return Boolean(config.SMTP_USER && config.SMTP_APP_PASSWORD);
}

export function isGeminiConfigured(config: Readonly<AppEnv> = env): boolean {
  return Boolean(config.GEMINI_API_KEY);
}

export function isOpenAiConfigured(config: Readonly<AppEnv> = env): boolean {
  return Boolean(config.OPENAI_API_KEY);
}

export function isLlmConfigured(config: Readonly<AppEnv> = env): boolean {
  if (config.E2E_MOCK_LLM && config.NODE_ENV !== 'production') {
    return true;
  }
  if (config.LLM_PROVIDER === 'hybrid') {
    // Each provider backs up the other, so one key is enough to serve every task.
    return isOpenAiConfigured(config) || isGeminiConfigured(config);
  }
  return config.LLM_PROVIDER === 'gemini'
    ? isGeminiConfigured(config)
    : isOpenAiConfigured(config);
}

export function isRedisConfigured(config: Readonly<AppEnv> = env): boolean {
  return Boolean(config.REDIS_URL);
}
