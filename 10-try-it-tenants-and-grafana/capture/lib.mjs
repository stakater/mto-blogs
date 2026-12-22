// Shared by the capture scripts: addresses read from the cluster, sign-ins
// that keep secrets in memory, the highlight from the screenshot guideline,
// and the "refresh until it appears" loop of the recording guideline.
import { request } from 'playwright';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

// A Playwright error ends with a call log that lists the values typed and the
// headers sent, cookies and passwords included. Rethrow its first line only.
export const firstLine = (what) => (e) => {
  throw new Error(`${what}: ${String(e?.message).split('\n')[0]}`);
};

// A person's Grafana session, saved by signin.mjs. It signs in as them, so it
// lives outside the repository.
export const sessionFile = (who) =>
  path.join(process.env.SESSION_DIR ?? path.join(os.homedir(), '.config', 'mto-blogs-grafana'), `${who}.json`);

export function savedSession(who) {
  const file = sessionFile(who);
  if (!existsSync(file)) throw new Error(`No saved session for ${who}. Run: node signin.mjs ${who}`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

// Grafana renews a session's token on a page load, and then no longer takes
// the old one: save the renewed session for the next run.
export async function saveSession(who, context) {
  const file = sessionFile(who);
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  // An older file may have a wider mode, which a write would keep.
  rmSync(file, { force: true });
  writeFileSync(file, JSON.stringify(await context.storageState()), { mode: 0o600 });
}

export const pause = (page, ms = 1500) => page.waitForTimeout(ms);

// The highlight from docs/guidelines/screenshots.md, drawn in the page.
// inside: for an element whose container clips an outline drawn round it;
// the outline then sits 3 px inside the element.
export async function highlight(locator, { inside = false } = {}) {
  await locator.scrollIntoViewIfNeeded();
  await locator.evaluate((el, offset) => {
    el.dataset.captureHighlight ??= JSON.stringify([el.style.outline, el.style.outlineOffset, el.style.borderRadius]);
    el.style.outline = '3px solid #EA7845';
    el.style.outlineOffset = offset;
    el.style.borderRadius = '6px';
  }, inside ? '-3px' : '4px');
}

// Takes off the highlights, and leaves the page's own styles as they were.
export const clearHighlights = (page) => page.evaluate(() => {
  for (const el of document.querySelectorAll('[data-capture-highlight]')) {
    [el.style.outline, el.style.outlineOffset, el.style.borderRadius] = JSON.parse(el.dataset.captureHighlight);
    delete el.dataset.captureHighlight;
  }
});

// Reload until the element appears: consoles don't update on their own. The
// recording guideline asks for a reload every 2 seconds.
export async function refreshUntil(page, locator, { timeout = 300000, every = 2000 } = {}) {
  const deadline = Date.now() + timeout;
  for (;;) {
    // The wait before the first reload also lets a click's request finish.
    if (await locator.first().waitFor({ timeout: every }).then(() => true, () => false)) return;
    if (Date.now() > deadline) throw new Error(`never appeared: ${locator}`);
    await page.reload({ waitUntil: 'domcontentloaded' }).catch((e) => {
      // After Ctrl-C the browser is gone: stop, don't spin.
      if (page.isClosed()) throw new Error('the page closed');
      console.error(`reload failed, trying again: ${String(e.message).split('\n')[0]}`);
    });
  }
}

// --- Grafana ----------------------------------------------------------------

// Grafana's administrator, read from the cluster into memory only.
function grafanaAdminCredentials() {
  const ns = process.env.GRAFANA_NAMESPACE ?? 'observability';
  const field = (k) => Buffer.from(oc('-n', ns, 'get', 'secret', 'grafana-admin-credentials',
    '-o', `jsonpath={.data.${k}}`), 'base64').toString();
  return { username: field('GF_SECURITY_ADMIN_USER'), password: field('GF_SECURITY_ADMIN_PASSWORD') };
}

// Grafana signs in through Dex on its own, so the form is behind
// disableAutoLogin.
export async function grafanaAdminState(browser) {
  const { username, password } = grafanaAdminCredentials();
  const context = await browser.newContext(contextOptions());
  const page = await context.newPage();
  await page.goto(url.grafana() + '/login?disableAutoLogin=true');
  await page.locator('input[name="user"]').fill(username).catch(firstLine('typing the administrator'));
  await page.locator('input[name="password"]').fill(password).catch(firstLine('typing the password'));
  await page.getByRole('button', { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 60000 });
  const state = await context.storageState();
  await context.close();
  return state;
}

// The administrator's API, with basic auth, as `g` in the tutorial. It does not
// need the browser, so it still works after the browser has closed.
export async function grafanaAdminAPI(base) {
  const api = await request.newContext({
    baseURL: base, ignoreHTTPSErrors: true, httpCredentials: { ...grafanaAdminCredentials(), send: 'always' },
  });
  const call = (method) => (p) => api[method](p).catch(firstLine(`${method.toUpperCase()} ${p}`));
  return { get: call('get'), post: call('post'), dispose: () => api.dispose() };
}

// The organization menu, and ?orgId= in Grafana before 13, switch the
// administrator's current organization, where an API call that names no
// organization lands, such as `g` in the tutorial. Put it back to the main
// organization.
export async function grafanaAdminBackToMain(base) {
  const api = await grafanaAdminAPI(base);
  let last = '';
  try {
    for (let i = 0; i < 10; i++) {
      try {
        const res = await api.post('/api/user/using/1');
        const me = res.ok() ? await (await api.get('/api/user')).json() : null;
        if (me?.orgId === 1) return;
        last = me ? `still in organization ${me.orgId}` : `HTTP ${res.status()}`;
      } catch (e) {
        last = e.message;
      }
      await new Promise((r) => setTimeout(r, 5000));
    }
  } finally {
    await api.dispose();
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
  await page.locator('input[type="password"]').first().fill(password).catch(firstLine('typing the password'));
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
