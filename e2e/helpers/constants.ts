export const E2E_API_PORT = Number(process.env.E2E_API_PORT ?? 4010);
export const E2E_WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 3010);
export const E2E_API_URL = `http://localhost:${E2E_API_PORT}`;
export const E2E_WEB_URL = `http://localhost:${E2E_WEB_PORT}`;

export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  'postgresql://tara:tara_dev_password@127.0.0.1:5434/tara_e2e?schema=public';

export const E2E_OWNER = {
  email: 'e2e-owner@tara.local',
  password: 'E2ePassword123!',
  name: 'TARA E2E Owner',
} as const;
