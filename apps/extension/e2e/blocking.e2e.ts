import http from 'node:http';
import path from 'node:path';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';

const EXTENSION_DIR = path.resolve('.output/chrome-mv3-dev');
const SITE_PORT = 4180;
const SITE = `http://example.test:${SITE_PORT}/`;

let server: http.Server;
let context: BrowserContext;
let popup: Page;

async function createAccount(): Promise<{ email: string; password: string; uid: string }> {
  const email = `ext${Date.now()}${Math.floor(Math.random() * 1e6)}@test.dev`;
  const password = 'secret12';
  const res = await fetch('http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const { localId } = (await res.json()) as { localId: string };
  return { email, password, uid: localId };
}

// The emulator accepts the magic "owner" token and skips security rules, which is fine for seeding.
async function seedBlocklist(uid: string) {
  const base = `http://localhost:8080/v1/projects/demo-focus/databases/(default)/documents/users/${uid}`;
  await fetch(`${base}/blocklists/bl1`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify({
      fields: {
        name: { stringValue: 'Distractions' },
        domains: { arrayValue: { values: [{ stringValue: 'example.test' }] } },
        androidPackages: { arrayValue: {} },
        defaultMode: { stringValue: 'strict' },
        createdAt: { integerValue: '1' },
        updatedAt: { integerValue: '1' },
      },
    }),
  });
}

test.beforeAll(async () => {
  server = http.createServer((_req, res) => {
    res.setHeader('content-type', 'text/html');
    res.end('<h1>Distracting site</h1>');
  });
  await new Promise<void>((resolve) => server.listen(SITE_PORT, resolve));

  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    args: [
      `--disable-extensions-except=${EXTENSION_DIR}`,
      `--load-extension=${EXTENSION_DIR}`,
      '--host-resolver-rules=MAP example.test 127.0.0.1',
    ],
  });
  let [worker] = context.serviceWorkers();
  worker ??= await context.waitForEvent('serviceworker');
  const extensionId = new URL(worker.url()).host;
  worker.on('console', (message) => console.log('[sw]', message.text()));

  const account = await createAccount();
  await seedBlocklist(account.uid);

  popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.getByLabel('Email').fill(account.email);
  await popup.getByLabel('Password').fill(account.password);
  await popup.getByRole('button', { name: 'Sign in' }).click();
  await expect(popup.getByRole('button', { name: 'Start focus' })).toBeVisible();
});

test.afterAll(async () => {
  await context?.close();
  await new Promise((resolve) => server?.close(resolve));
});

const blockedHeading = (page: Page) => page.getByRole('heading', { name: /blocked during your focus session/ });
const siteHeading = (page: Page) => page.getByRole('heading', { name: 'Distracting site' });

test('blocks the listed site during focus and releases it when paused', async () => {
  const site = await context.newPage();
  await site.goto(SITE);
  await expect(siteHeading(site)).toBeVisible();

  await popup.getByLabel('Blocklist').selectOption({ label: 'Distractions' });
  await popup.getByRole('button', { name: 'Start focus' }).click();
  await expect(popup.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(popup.getByText('Blocking 1 site on this browser')).toBeVisible();

  await site.goto(SITE);
  await expect(blockedHeading(site)).toBeFocused();
  await expect(site.getByRole('button', { name: 'Go back' })).toBeVisible();
  await expect(site.getByRole('button', { name: /Continue to/ })).toHaveCount(0);

  await popup.getByRole('button', { name: 'Pause' }).click();
  await expect(popup.getByText('No sites are blocked on this browser right now.')).toBeVisible();
  await site.goto(SITE);
  await expect(siteHeading(site)).toBeVisible();

  await popup.getByRole('button', { name: 'Stop' }).click();
  await expect(popup.getByRole('button', { name: 'Start focus' })).toBeVisible();
  await site.close();
});

test('mindful pause delays access and then returns to the exact page', async () => {
  await popup.getByText('Mindful pause', { exact: true }).click();
  await popup.getByLabel('Blocklist').selectOption({ label: 'Distractions' });
  await popup.getByRole('button', { name: 'Start focus' }).click();
  await expect(popup.getByRole('button', { name: 'Pause' })).toBeVisible();

  const site = await context.newPage();
  await site.goto(`${SITE}?page=2#section`);
  const proceed = site.getByRole('button', { name: 'Continue to example.test for 5 minutes' });
  await expect(proceed).toBeDisabled();
  await expect(site.getByText(/You can continue in \d+ seconds/)).toBeVisible();

  await expect(proceed).toBeEnabled({ timeout: 15_000 });
  await proceed.click();
  await expect(siteHeading(site)).toBeVisible();
  expect(site.url()).toBe(`${SITE}?page=2#section`);

  await site.reload();
  await expect(siteHeading(site)).toBeVisible();
  await site.close();

  await popup.getByRole('button', { name: 'Stop' }).click();
});
