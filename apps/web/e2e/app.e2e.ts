import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function signUp(page: Page) {
  await page.goto('/');
  await expect(page).toHaveURL(/sign-in/);
  const email = `user${Date.now()}${Math.floor(Math.random() * 1e6)}@test.dev`;
  await page.getByRole('link', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/sign-up/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('secret12');
  await page.getByLabel('Confirm password').fill('secret12');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Focus timer' })).toBeVisible();
}

test.describe('authentication screens', () => {
  test('rejects mismatching passwords on sign-up', async ({ page }) => {
    await page.goto('/sign-up');
    await page.getByLabel('Email').fill('mismatch@test.dev');
    await page.getByLabel('Password', { exact: true }).fill('secret12');
    await page.getByLabel('Confirm password').fill('secret13');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('The passwords do not match.')).toBeVisible();
  });

  test('offers a password reset without revealing whether the account exists', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByRole('link', { name: 'Forgot your password?' }).click();
    await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
    await page.getByLabel('Email').fill('nobody@test.dev');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'reset link is on its way' })).toBeVisible();
  });

  test('has no WCAG violations on the signed-out screens in any theme', async ({ page }) => {
    for (const route of ['/sign-in', '/sign-up', '/forgot-password']) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      for (const theme of ['light', 'dark', 'high-contrast']) {
        await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
        const { violations } = await a11y(page);
        expect(violations.map((v) => `${route}/${theme}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
      }
    }
  });
});

const a11y = (page: Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();

test.describe('focus timer', () => {
  test('starts, pauses, resumes and stops a session with accessible status', async ({ page }) => {
    await signUp(page);

    await page.getByRole('button', { name: 'Start focus' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(page.getByText('Blocking is on')).toBeVisible();
    await expect(page.getByRole('timer')).toHaveAttribute('aria-label', /Focus\. 25:00 remaining/);
    await expect(page.getByRole('status')).toHaveText('Focus session started for 25 minutes.');

    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible();
    await expect(page.getByText('Blocking is off')).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Session paused.');

    await page.getByRole('button', { name: 'Resume' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByRole('button', { name: 'Start focus' })).toBeVisible();
  });

  test('keeps a second tab in sync in real time', async ({ page, context }) => {
    await signUp(page);
    const other = await context.newPage();
    await other.goto('/');
    await expect(other.getByRole('button', { name: 'Start focus' })).toBeEnabled();

    await page.getByRole('button', { name: 'Start focus' }).click();
    await expect(other.getByRole('button', { name: 'Pause' })).toBeVisible();
    await other.getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByRole('button', { name: 'Start focus' })).toBeVisible();
  });
});

test.describe('settings', () => {
  test('applies theme, text size and language and remembers them after reload', async ({ page }) => {
    await signUp(page);
    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeFocused();

    await page.getByText('High contrast', { exact: true }).click();
    await page.getByText('Extra large', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'high-contrast');
    await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'xlarge');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'high-contrast');
    await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'xlarge');

    await page.getByText('Português (Brasil)').click();
    await expect(page.getByRole('heading', { name: 'Configurações' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  });
});

test.describe('tasks', () => {
  test('adds a task and marks it done', async ({ page }) => {
    await signUp(page);
    await page.getByRole('link', { name: 'Tasks' }).click();
    await page.getByLabel('Task title').fill('Write report');
    await page.getByRole('button', { name: 'Add task' }).click();
    await expect(page.getByText('Write report')).toBeVisible();
    await page.getByRole('checkbox', { name: 'Mark as done: Write report' }).check();
    await expect(page.getByText('Done')).toBeVisible();
  });
});

test.describe('insights', () => {
  test('shows the week table after a focus session and stays accessible', async ({ page }) => {
    await signUp(page);
    await page.getByRole('button', { name: 'Start focus' }).click();
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    await page.waitForTimeout(1200);
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByRole('button', { name: 'Start focus' })).toBeVisible();

    await page.getByRole('link', { name: 'Insights' }).click();
    await expect(page.getByRole('table', { name: 'Focus time over the last 7 days' })).toBeVisible();
    await expect(page.getByRole('row')).toHaveCount(8);
    for (const theme of ['light', 'dark', 'high-contrast']) {
      await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
      const { violations } = await a11y(page);
      expect(violations.map((v) => `${theme}: ${v.id}`)).toEqual([]);
    }
  });
});

test.describe('accessibility', () => {
  test('has no WCAG A/AA violations on any page in any theme', async ({ page }) => {
    await signUp(page);
    const themes = ['light', 'dark', 'protanopia', 'deuteranopia', 'tritanopia', 'high-contrast'];

    for (const route of ['Timer', 'Tasks', 'Habits', 'Blocklists', 'Insights', 'Settings']) {
      await page.getByRole('link', { name: route, exact: true }).click();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      for (const theme of themes) {
        await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
        const { violations } = await a11y(page);
        expect(violations.map((v) => `${route}/${theme}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
      }
    }
  });

  test('reflows at 320px width with the largest text size', async ({ page }) => {
    await signUp(page);
    await page.evaluate(() => (document.documentElement.dataset.fontScale = 'xlarge'));
    await page.setViewportSize({ width: 320, height: 640 });
    for (const route of ['Timer', 'Tasks', 'Settings']) {
      await page.getByRole('link', { name: route, exact: true }).click();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${route} scrolls horizontally`).toBeLessThanOrEqual(0);
    }
  });
});
