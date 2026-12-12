import { expect, test } from '@playwright/test';
import {
  assertNoHorizontalOverflow,
  attachBrowserErrorCollector,
  loginAsE2eOwner,
  waitForNuxtHydration,
} from '../helpers/browser';

test.describe('Flow 3 — Portfolio Insights (/admin/insights, ECharts & Live Sync)', () => {
  test('renders deterministic metrics, runs AI evaluation, renders Apache ECharts canvases, and handles dark mode cleanly', async ({
    page,
  }) => {
    const errors = attachBrowserErrorCollector(page);
    await loginAsE2eOwner(page);

    await page.goto('/admin/insights');
    await waitForNuxtHydration(page);

    await expect(page.getByRole('heading', { name: /Portfolio & Journal Insights/ })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Trigger manual AI evaluation (uses MockE2eLlmProvider)
    await page.getByRole('button', { name: /RUN AI EVALUATION|RE-EVALUATE NOW/i }).click();
    await expect(page.getByText('SYNCED // LIVE')).toBeVisible();
    await expect(page.getByText('mock-e2e :: mock-e2e-v1')).toBeVisible();
    await expect(page.getByText(/AUDIT CHECKPOINT/)).toBeVisible();

    // Verify Apache ECharts rendered at least 2 visible non-zero canvases
    await page.waitForFunction(() => {
      const canvases = Array.from(document.querySelectorAll('canvas'));
      return canvases.filter((c) => {
        const rect = c.getBoundingClientRect();
        return rect.width > 100 && rect.height > 100;
      }).length >= 2;
    });

    // Verify Dark & Light theme switching causes zero console/page errors
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page.waitForTimeout(200);
    await assertNoHorizontalOverflow(page);
    await page.evaluate(() => document.documentElement.classList.remove('dark'));

    errors.assertClean();
  });
});
