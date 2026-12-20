import { expect, test } from '@playwright/test';
import {
  assertNoHorizontalOverflow,
  attachBrowserErrorCollector,
  loginAsE2eOwner,
  waitForNuxtHydration,
} from '../helpers/browser';

const SAMPLE_JD = `Full-stack TypeScript Engineer

We are hiring a Full-stack TypeScript Engineer to build web applications with Vue, Nuxt, Node.js, and PostgreSQL.

Requirements:
- 1+ years of experience with Vue 3 and TypeScript
- Backend API development using Node.js, Express, and PostgreSQL
- Experience delivering end-to-end full-stack projects with clean architecture

Nice to have:
- Include links to your GitHub or portfolio projects when applying
`;

test.describe('Flow 2 — Career AI (JD -> Analysis Engine 3.0 -> Tailored CV Studio & Print)', () => {
  test('ingests JD, runs compatibility analysis, opens evidence drawer, edits CV, exports Markdown & print view without mutating base Profile', async ({
    page,
    context,
  }) => {
    const errors = attachBrowserErrorCollector(page);
    await loginAsE2eOwner(page);

    // 1. Ingest Paste JD
    await page.goto('/admin/career-ai');
    await waitForNuxtHydration(page);
    await page.getByPlaceholder(/Backend Engineer/i).fill('Full-stack TypeScript Engineer');
    await page.getByPlaceholder(/Acme Tech/i).fill('E2E Labs');
    await page
      .getByPlaceholder(/Paste full job requirements/i)
      .fill(SAMPLE_JD);
    await page.getByRole('button', { name: 'Ingest & Normalize' }).click();

    await page.waitForURL(/\/admin\/career-ai\/jds\/[0-9a-f-]+$/);
    await waitForNuxtHydration(page);

    // 2. Structure JD if not already structured
    const extractBtn = page.getByRole('button', { name: 'Extract Requirements' });
    if (await extractBtn.isVisible()) {
      await extractBtn.click();
    }
    await expect(page.getByText('Structured JD Blueprint')).toBeVisible();
    await expect(page.getByText('REQ-01').first()).toBeVisible();

    // 3. Run Compatibility Analysis (SSE + MockE2eLlmProvider)
    await page.getByRole('button', { name: 'Analyze Compatibility' }).click();
    await expect(page.getByText('Overview & Scores')).toBeVisible();
    await expect(page.getByText(/Engine 3\.2\.0/).first()).toBeVisible();

    // Switch to Requirements tab (Engine 3.0 per-requirement view)
    await page.getByRole('button', { name: /^Requirements/ }).click();
    await expect(page.getByText('REQ-01').first()).toBeVisible();
    await expect(page.getByText('REQ-04').first()).toBeVisible();

    // Switch to Gap Analysis tab & open Evidence Drawer from Overview
    await page.getByRole('button', { name: 'Gap Analysis' }).click();
    await page.getByRole('button', { name: 'Overview & Scores' }).click();

    const evidenceChip = page.locator('button', { hasText: 'EV-01' }).first();
    if (await evidenceChip.isVisible()) {
      await evidenceChip.click();
      await expect(page.getByText(/Evidence/i).first()).toBeVisible();
      await page.keyboard.press('Escape');
    }

    // 4. Generate Tailored CV (auto-navigates to Studio)
    await page.getByRole('button', { name: 'Generate Tailored CV' }).click();
    await page.waitForURL(/\/admin\/career-ai\/cvs\/[0-9a-f-]+$/);
    await waitForNuxtHydration(page);

    await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();

    // Every generated bullet shows the portfolio statement behind it
    await page.getByText('Check sources').first().click();
    await expect(page.getByText(/From your portfolio:/).first()).toBeVisible();

    // Edit summary -> dirty badge -> Save
    const summaryBox = page
      .locator('details', { hasText: 'Professional Summary' })
      .locator('textarea:visible')
      .first();
    const originalSummary = await summaryBox.inputValue();
    await summaryBox.click();
    await summaryBox.fill(`${originalSummary} Focused on automated testing.`);
    await expect(summaryBox).toHaveValue(/Focused on automated testing\./);
    await expect(page.getByText('Unsaved')).toBeVisible();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();

    // Download Markdown trigger + verify Print view
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download .md' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.md$/);

    // Open Print View in new tab or directly via URL
    const studioUrl = page.url();
    const printPage = await context.newPage();
    const printErrors = attachBrowserErrorCollector(printPage);
    await printPage.goto(`${studioUrl}/print`);
    await waitForNuxtHydration(printPage);

    await expect(printPage.getByRole('button', { name: 'Print / Save as PDF' })).toBeVisible();
    await expect(printPage.getByText('Focused on automated testing.')).toBeVisible();
    await assertNoHorizontalOverflow(printPage);

    // Under @media print, the .no-print toolbar must be hidden
    await printPage.emulateMedia({ media: 'print' });
    await expect(printPage.getByRole('button', { name: 'Print / Save as PDF' })).toBeHidden();
    await printPage.emulateMedia({ media: 'screen' });
    printErrors.assertClean();
    await printPage.close();

    // 5. Verify Base Profile on '/' was never mutated by CV edits
    await page.goto('/');
    await waitForNuxtHydration(page);
    await expect(page.getByText('Full-stack TypeScript Engineer').first()).toBeVisible();
    await expect(page.getByText('Focused on automated testing.')).toHaveCount(0);

    errors.assertClean();
  });
});
