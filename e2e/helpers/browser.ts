import { expect, type Page } from '@playwright/test';
import { E2E_OWNER } from './constants';

export interface ErrorCollector {
  assertClean: () => void;
}

export function attachBrowserErrorCollector(page: Page): ErrorCollector {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!text.includes('404')) {
        consoleErrors.push(text);
      }
    }
  });

  return {
    assertClean() {
      expect(pageErrors, `Unexpected page errors: ${pageErrors.join(' | ')}`).toEqual([]);
      expect(consoleErrors, `Unexpected console errors: ${consoleErrors.join(' | ')}`).toEqual([]);
    },
  };
}

export async function waitForNuxtHydration(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    Boolean((document.querySelector('#__nuxt') as { __vue_app__?: unknown } | null)?.__vue_app__),
  );
}

export async function loginAsE2eOwner(page: Page): Promise<void> {
  await page.goto('/admin/login');
  await waitForNuxtHydration(page);
  await page.locator('input[type="email"]').fill(E2E_OWNER.email);
  await page.locator('input[type="password"]').fill(E2E_OWNER.password);
  const submitBtn = page.locator('button[type="submit"]');
  await expect(submitBtn).toBeVisible();
  await expect(submitBtn).toBeEnabled();
  // The holographic login card uses continuous ambient floating motion, so bypass Playwright's frame-stability wait.
  await submitBtn.click({ force: true });
  await page.waitForURL(/\/admin$/);
  await waitForNuxtHydration(page);
}

export async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}
