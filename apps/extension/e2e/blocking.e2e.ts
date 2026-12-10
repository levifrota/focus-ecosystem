import http from 'node:http';
import path from 'node:path';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';

const EXTENSION_DIR = path.resolve('.output/chrome-mv3-dev');
const SITE_PORT = 4180;
const SITE = `http://example.test:${SITE_PORT}/`;

let server: http.Server;
let context: BrowserContext;
let popup: Page;
let accountUid = '';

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

// The always-on block is managed from the web app and the phone; the test writes it directly (password "focus").
async function seedStanding(uid: string, mode: 'strict' | 'mindful', domains: string[], locked: boolean) {
  const text = (value: string) => ({ stringValue: value });
  const lock = locked
    ? {
        mapValue: {
          fields: {
            scope: text('list'),
            salt: text('AAECAwQFBgcICQoLDA0ODw=='),
            hash: text('TllWe/+q+zA5/RXmBZgV3R7s4RNDSujPWinuRwWBm/A='),
            iterations: { integerValue: '1000' },
          },
        },
      }
    : { nullValue: null };
  const base = `http://localhost:8080/v1/projects/demo-focus/databases/(default)/documents/users/${uid}`;
  await fetch(`${base}/settings/standing`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify({
      fields: {
        domains: { arrayValue: { values: domains.map(text) } },
        mode: text(mode),
        lock,
        updatedAt: { integerValue: String(Date.now()) },
      },
    }),
  });
}

// Locks are created on the web app and the phone, so the test plants a locked session (password "focus").
async function seedLockedSession(uid: string) {
  const now = Date.now();
  const int = (value: number) => ({ integerValue: String(value) });
  const text = (value: string) => ({ stringValue: value });
  const none = { nullValue: null };
  const base = `http://localhost:8080/v1/projects/demo-focus/databases/(default)/documents/users/${uid}`;
  await fetch(`${base}/runtime/activeSession`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: 'Bearer owner' },
    body: JSON.stringify({
      fields: {
        status: text('running'),
        sessionId: text('locked-session'),
        mode: text('pomodoro'),
        phase: text('focus'),
        cycleIndex: int(1),
        cyclesPlanned: int(4),
        startedAt: int(now),
        phaseStartedAt: int(now),
        phaseEndsAt: int(now + 25 * 60_000),
        plannedPhaseMs: int(25 * 60_000),
        remainingMsAtPause: none,
        config: {
          mapValue: {
            fields: {
              focusMs: int(25 * 60_000),
              shortBreakMs: int(5 * 60_000),
              longBreakMs: int(15 * 60_000),
              cyclesBeforeLongBreak: int(4),
              deepWorkMs: int(90 * 60_000),
            },
          },
        },
        blocklistId: text('bl1'),
        blockMode: text('strict'),
        taskId: none,
        lock: {
          mapValue: {
            fields: {
              scope: text('list'),
              salt: text('AAECAwQFBgcICQoLDA0ODw=='),
              hash: text('TllWe/+q+zA5/RXmBZgV3R7s4RNDSujPWinuRwWBm/A='),
              iterations: int(1000),
            },
          },
        },
        originDeviceId: text('seed'),
        version: int(1000),
        updatedAt: int(now),
        serverUpdatedAt: { timestampValue: new Date(now).toISOString() },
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
  accountUid = account.uid;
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

test('asks for the lock password before pausing or stopping a locked session', async () => {
  await seedLockedSession(accountUid);
  await expect(popup.getByText('Locked: pausing or stopping needs your password.')).toBeVisible();

  await popup.getByRole('button', { name: 'Pause' }).click();
  await popup.getByLabel('Enter the lock password').fill('lion');
  await popup.getByRole('button', { name: 'Confirm' }).click();
  await expect(popup.getByText('Wrong password.')).toBeVisible();

  await popup.getByLabel('Enter the lock password').fill('focus');
  await popup.getByRole('button', { name: 'Confirm' }).click();
  await expect(popup.getByRole('button', { name: 'Resume' })).toBeVisible();

  await popup.getByRole('button', { name: 'Stop' }).click();
  await popup.getByLabel('Enter the lock password').fill('focus');
  await popup.getByRole('button', { name: 'Confirm' }).click();
  await expect(popup.getByRole('button', { name: 'Start focus' })).toBeVisible();
});

test('blocks always-blocked sites with no session and guards sign-out with the password', async () => {
  await seedStanding(accountUid, 'strict', ['example.test'], true);
  const site = await context.newPage();
  await expect(async () => {
    await site.goto(SITE);
    await expect(site.getByRole('heading', { name: 'This site is always blocked' })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(site.getByRole('button', { name: /Continue to/ })).toHaveCount(0);

  await popup.getByRole('button', { name: 'Sign out' }).click();
  await popup.getByLabel('Enter the lock password').fill('lion');
  await popup.getByRole('button', { name: 'Confirm' }).click();
  await expect(popup.getByText('Wrong password.')).toBeVisible();
  await popup.getByRole('button', { name: 'Cancel' }).click();
  await expect(popup.getByText('Signed in as')).toBeVisible();
  await site.close();
});

test('a mindful always-blocked site makes you pause and then lets you in', async () => {
  // The earlier mindful test left a five-minute pass for this site.
  const [worker] = context.serviceWorkers();
  await worker!.evaluate(() => chrome.storage.local.remove('allowances'));
  await seedStanding(accountUid, 'mindful', ['example.test'], false);
  const site = await context.newPage();
  const proceed = site.getByRole('button', { name: 'Continue to example.test for 5 minutes' });
  await expect(async () => {
    await site.goto(SITE);
    await expect(proceed).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(proceed).toBeDisabled();
  await expect(proceed).toBeEnabled({ timeout: 15_000 });
  await proceed.click();
  await expect(siteHeading(site)).toBeVisible();

  await seedStanding(accountUid, 'strict', [], false);
  await site.close();
});
