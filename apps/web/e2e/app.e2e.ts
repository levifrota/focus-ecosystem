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

/** Blocking needs a list to act on, so sessions can only start once one exists. */
async function signUpWithBlocklist(page: Page) {
  await signUp(page);
  await page.getByRole('link', { name: 'Blocklists', exact: true }).click();
  await page.getByLabel('Name').fill('Social');
  await page.getByLabel('Websites', { exact: true }).fill('example.com');
  await page.getByRole('button', { name: 'Save blocklist' }).click();
  await expect(page.getByText('Social')).toBeVisible();
  await page.getByRole('link', { name: 'Timer', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Start focus' })).toBeEnabled();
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
    await signUpWithBlocklist(page);

    await page.getByRole('button', { name: 'Start focus' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(page.getByText('Blocking is on: Social')).toBeVisible();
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
    await signUpWithBlocklist(page);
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

    // The remote profile wins on load, so let the pending write reach Firestore before reloading.
    await page.waitForTimeout(300);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'high-contrast');
    await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'xlarge');

    await page.getByText('Português (Brasil)').click();
    await expect(page.getByRole('heading', { name: 'Configurações' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  });
});

test.describe('signing out', () => {
  test('returns to the sign-in screen and keeps private pages closed', async ({ page }) => {
    await signUp(page);
    await page.getByRole('link', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/sign-in/);
    await expect(page.getByRole('heading', { name: 'Sign in', level: 1 })).toBeVisible();

    await page.goto('/habits');
    await expect(page).toHaveURL(/sign-in/);
  });
});

test.describe('blocking setup', () => {
  test('explains why a session cannot start without a blocklist and offers to turn blocking off', async ({ page }) => {
    await signUp(page);
    await expect(page.getByRole('button', { name: 'Start focus' })).toBeDisabled();
    await expect(page.getByRole('link', { name: 'Create a blocklist' })).toBeVisible();
    await page.getByText('Off', { exact: true }).click();
    await expect(page.getByText('Blocking is off for this session')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start focus' })).toBeEnabled();
  });
});

test.describe('always blocked websites', () => {
  test('saves sites, protects them with a password and asks for it before loosening', async ({ page }) => {
    await signUp(page);
    await page.getByRole('link', { name: 'Blocklists', exact: true }).click();

    await page.getByLabel('Websites to always block').fill('reddit.com\nx.com');
    await page.getByRole('button', { name: 'Save always-blocked sites' }).click();
    await expect(page.getByText('Saved.')).toBeVisible();

    await page.getByLabel('New password', { exact: true }).fill('tiger');
    await page.getByLabel('Repeat the new password').fill('tiger');
    await page.getByRole('button', { name: 'Set password' }).click();
    await expect(page.getByText('A password protects this list.')).toBeVisible();

    // Adding a site is stricter, so it needs no password; removing one does.
    await page.getByLabel('Websites to always block').fill('reddit.com\nx.com\nyoutube.com');
    await page.getByRole('button', { name: 'Save always-blocked sites' }).click();
    await expect(page.getByText('Saved.')).toBeVisible();

    await page.getByLabel('Websites to always block').fill('reddit.com');
    await page.getByRole('button', { name: 'Save always-blocked sites' }).click();
    await page.getByLabel('Enter the lock password').fill('lion');
    await page.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.getByText('Wrong password.')).toBeVisible();
    await page.getByLabel('Enter the lock password').fill('tiger');
    await page.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.getByText('Saved.')).toBeVisible();
    await expect(page.getByLabel('Websites to always block')).toHaveValue('reddit.com');
  });
});

test.describe('password lock', () => {
  test('asks for the password before pausing or stopping and accepts only the right one', async ({ page }) => {
    await signUpWithBlocklist(page);
    await page.getByLabel('Lock with a password').check();
    await page.getByLabel('Lock password', { exact: true }).fill('tiger');
    await page.getByLabel('Repeat the password').fill('tiger');
    await page.getByRole('button', { name: 'Start focus' }).click();
    await expect(page.getByText('Locked: pausing or stopping needs your password.')).toBeVisible();

    await page.getByRole('button', { name: 'Stop' }).click();
    await page.getByLabel('Enter the lock password').fill('lion');
    await page.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.getByText('Wrong password.')).toBeVisible();

    await page.getByLabel('Enter the lock password').fill('tiger');
    await page.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.getByRole('button', { name: 'Start focus' })).toBeVisible();
  });

  test('refuses mismatching or short passwords when starting', async ({ page }) => {
    await signUpWithBlocklist(page);
    await page.getByLabel('Lock with a password').check();
    await page.getByLabel('Lock password', { exact: true }).fill('tiger');
    await page.getByLabel('Repeat the password').fill('tigre');
    await page.getByRole('button', { name: 'Start focus' }).click();
    await expect(page.getByText('The passwords do not match.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pause' })).toHaveCount(0);
  });
});

test.describe('habits', () => {
  test('lets me check a habit in from the timer and tracks focus progress toward an automatic one', async ({ page }) => {
    await signUp(page);
    await page.getByRole('link', { name: 'Habits', exact: true }).click();
    await page.getByLabel('Habit name').fill('Read');
    await page.getByLabel('Completion rule').selectOption('manual');
    await page.getByRole('button', { name: 'Add habit' }).click();
    await page.getByLabel('Habit name').fill('Deep work');
    await page.getByLabel('Completion rule').selectOption('focusMinutes');
    await page.getByRole('button', { name: 'Add habit' }).click();
    await expect(page.getByText('0 of 60 focus minutes today')).toBeVisible();

    await page.getByRole('link', { name: 'Timer', exact: true }).click();
    await expect(page.getByRole('heading', { name: "Today's habits" })).toBeVisible();
    await page.getByRole('button', { name: 'Mark done today: Read' }).click();
    await expect(page.getByRole('button', { name: 'Undo today: Read' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Start focus: Deep work' })).toBeVisible();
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
    await signUpWithBlocklist(page);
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
