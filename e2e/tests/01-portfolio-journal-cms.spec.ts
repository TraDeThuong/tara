import { expect, test } from '@playwright/test';
import {
  assertNoHorizontalOverflow,
  attachBrowserErrorCollector,
  loginAsE2eOwner,
  waitForNuxtHydration,
} from '../helpers/browser';

test.describe('Flow 1 — Public Portfolio, Journal, Contact & Admin CMS', () => {
  test('renders PUBLISHED items, hides DRAFTs (404), submits Contact, and publishes a new Skill live', async ({
    page,
  }) => {
    const errors = attachBrowserErrorCollector(page);

    // 1. Public Portfolio SSR & client hydration
    await page.goto('/');
    await waitForNuxtHydration(page);
    await expect(page.getByText('TARA E2E Owner').first()).toBeVisible();
    await expect(page.getByText('E2E TARA Platform').first()).toBeVisible();
    await expect(page.getByText('HiddenDraftSkill')).toHaveCount(0);
    await expect(page.getByText('E2E Secret Draft Project')).toHaveCount(0);
    await assertNoHorizontalOverflow(page);

    // 2. Public Journal & DRAFT slug 404 boundaries
    await page.goto('/journal');
    await waitForNuxtHydration(page);
    await expect(page.getByText('E2E Architecture Notes').first()).toBeVisible();
    await expect(page.getByText('E2E Draft Post')).toHaveCount(0);

    const draftProjectRes = await page.goto('/projects/e2e-draft-project');
    expect(draftProjectRes?.status()).toBe(404);

    const draftPostRes = await page.goto('/journal/e2e-draft-post');
    expect(draftPostRes?.status()).toBe(404);

    // 3. Public Contact Form submission + Mobile & Dark mode layout check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await waitForNuxtHydration(page);
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await assertNoHorizontalOverflow(page);
    await page.evaluate(() => document.documentElement.classList.remove('dark'));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('input[name="senderName"]').fill('Jane E2E Recruiter');
    await page.locator('input[name="senderEmail"]').fill('jane.e2e@example.test');
    await page.locator('input[name="subject"]').fill('Full-stack TypeScript Role');
    await page.locator('textarea').last().fill('Hello, we reviewed your E2E portfolio and would love to chat.');
    const contactSubmit = page.locator('section form button[type="submit"]').last();
    await expect(contactSubmit).toBeEnabled();
    await contactSubmit.click({ force: true });
    await expect(page.getByText('Packet Delivered to Inbox')).toBeVisible();

    // 4. Unauthenticated admin redirect -> Login -> Create & Publish Skill -> Verify live on '/'
    await page.goto('/admin/skills');
    await page.waitForURL(/\/admin\/login/);

    await loginAsE2eOwner(page);
    await page.goto('/admin/skills');
    await waitForNuxtHydration(page);

    await page.getByRole('button', { name: 'Add New Skill' }).click();
    await page.getByPlaceholder(/TypeScript, Distributed Systems/i).fill('PlaywrightE2ESkill');
    await page.getByPlaceholder(/Languages, Backend/i).fill('Frontend');

    // Switch Deployment State from DRAFT to PUBLISHED
    await page.getByRole('dialog').getByRole('combobox').last().click();
    await page.getByRole('option', { name: 'PUBLISHED' }).click();
    await page.getByRole('button', { name: 'Deploy Skill Node' }).click();

    // Wait for modal to close after POST /skills + cache invalidation completes
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByText('PlaywrightE2ESkill').first()).toBeVisible();

    // Verify immediate public visibility (MemoryCache invalidated)
    await page.goto('/');
    await waitForNuxtHydration(page);
    await expect(page.getByText('PlaywrightE2ESkill').first()).toBeVisible();

    errors.assertClean();
  });
});
