// Shared by the capture scripts: addresses read from the cluster, sign-ins
// that keep secrets in memory, the highlight from the screenshot guideline,
// and the "refresh until it appears" loop of the recording guideline.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const oc = (...args) =>
  execFileSync('oc', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// Addresses come from the cluster, so the scripts work on any cluster.
const host = (ns, svc) => 'https://' + oc('-n', ns, 'get', 'route', '-o',
  `jsonpath={range .items[?(@.spec.to.name=="${svc}")]}{.spec.host}{end}`);
export const url = {
  grafana: () => host(process.env.GRAFANA_NAMESPACE ?? 'observability', 'grafana-service'),
  mto: () => host('multi-tenant-operator', 'tenant-operator-console'),
};

export const contextOptions = (width = 1440, height = 900) => ({
  viewport: { width, height },
  deviceScaleFactor: 2,
  colorScheme: 'light',
  locale: 'en-US',
  ignoreHTTPSErrors: true,
});

// A person's Grafana session, saved by signin.mjs. It signs in as them, so it
// lives outside the repository.
export const sessionFile = (who) =>
  path.join(process.env.SESSION_DIR ?? path.join(os.homedir(), '.config', 'mto-blogs-grafana'), `${who}.json`);

export function savedSession(who) {
  const file = sessionFile(who);
  if (!existsSync(file)) throw new Error(`No saved session for ${who}. Run: node signin.mjs ${who}`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

export const pause = (page, ms = 1500) => page.waitForTimeout(ms);

// The highlight from docs/guidelines/screenshots.md, drawn in the page.
// inside: for an element whose container clips an outline drawn round it.
export async function highlight(locator, { inside = false } = {}) {
  await locator.scrollIntoViewIfNeeded();
  await locator.evaluate((el, offset) => {
    el.style.outline = '3px solid #EA7845';
    el.style.outlineOffset = offset;
    el.style.borderRadius = '6px';
  }, inside ? '-3px' : '4px');
}

// Reload until the element appears: consoles don't update on their own.
export async function refreshUntil(page, locator, { timeout = 300000, every = 3000 } = {}) {
  const deadline = Date.now() + timeout;
  for (;;) {
    if (await locator.first().isVisible().catch(() => false)) return;
    if (Date.now() > deadline) throw new Error(`never appeared: ${locator}`);
    await page.waitForTimeout(every);
    await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
    await locator.first().waitFor({ timeout: every }).catch(() => {});
  }
}

// --- Grafana ----------------------------------------------------------------

// Grafana's administrator: the password is read from the cluster, in memory.
// Grafana signs in through Dex on its own, so the form is behind
// disableAutoLogin.
export async function grafanaAdminState(browser) {
  const ns = process.env.GRAFANA_NAMESPACE ?? 'observability';
  const field = (k) => Buffer.from(oc('-n', ns, 'get', 'secret', 'grafana-admin-credentials',
    '-o', `jsonpath={.data.${k}}`), 'base64').toString();
  const context = await browser.newContext(contextOptions());
  const page = await context.newPage();
  await page.goto(url.grafana() + '/login?disableAutoLogin=true');
  await page.locator('input[name="user"]').fill(field('GF_SECURITY_ADMIN_USER'));
  await page.locator('input[name="password"]').fill(field('GF_SECURITY_ADMIN_PASSWORD'));
  await page.getByRole('button', { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60000 });
  const state = await context.storageState();
  await context.close();
  return state;
}

// The administrator's current organization is also where the Grafana Operator
// writes (it sends no organization). Every switch in the UI is put back to the
// main organization at once.
export async function grafanaAdminBackToMain(page) {
  let last = '';
  for (let i = 0; i < 10; i++) {
    // The error of a failed request lists the session cookie: keep only its first line.
    const res = await page.request.post(url.grafana() + '/api/user/using/1')
      .catch((e) => { last = String(e.message).split('\n')[0]; return null; });
    if (res?.ok()) return;
    if (res) last = `HTTP ${res.status()}`;
    await page.waitForTimeout(5000);
  }
  throw new Error(`could not switch the administrator back to the main organization: ${last}`);
}

// Close what Grafana shows on top of a fresh page: news, what's new, tours.
export async function grafanaSettle(page) {
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  for (const name of [/close/i, /dismiss/i, /skip/i]) {
    const b = page.getByRole('button', { name }).first();
    if (await b.isVisible().catch(() => false)) await b.click().catch(() => {});
  }
  await pause(page, 1000);
}

// --- Multi-Tenant Operator console ------------------------------------------

// The built-in account; its password is read from the cluster, in memory.
export async function mtoState(browser) {
  const password = Buffer.from(oc('-n', 'multi-tenant-operator', 'get', 'secret',
    'tenant-operator-console-credentials', '-o', 'jsonpath={.data.passwordPlainText}'), 'base64').toString();
  const context = await browser.newContext(contextOptions());
  const page = await context.newPage();
  await page.goto(url.mto() + '/').catch(() => {});
  const email = page.locator('input[name="login"], input[type="email"]').first();
  await email.waitFor({ timeout: 60000 });
  await email.fill('mto@stakater.com');
  await page.locator('input[type="password"]').first().fill(password);
  await page.getByRole('button', { name: /sign in|log ?in/i }).first().click();
  const grant = page.getByRole('button', { name: /grant access/i });
  await Promise.race([
    page.waitForURL((u) => !u.pathname.includes('/dex'), { timeout: 60000 }),
    grant.waitFor({ timeout: 60000 }).then(() => grant.click()),
  ]);
  await page.waitForURL((u) => !u.pathname.includes('/dex'), { timeout: 60000 });
  // The session is the OIDC user the console keeps in localStorage.
  await page.waitForFunction(() => Object.keys(localStorage).some((k) => k.startsWith('oidc.user:')), null, { timeout: 60000 });
  const state = await context.storageState();
  await context.close();
  return state;
}
