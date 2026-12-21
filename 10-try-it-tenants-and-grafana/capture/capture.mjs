// Captures the tutorial's screenshots and clips, from a real run of its steps.
// Run each part when the tutorial reaches it:
//
//   node capture.mjs create   step 6: creates globex in the console
//                             (shots 01, 02; clip 01-create-tenant)
//   node capture.mjs inside   step 7: globex's organization (shots 03 to 06)
//   node capture.mjs people   steps 9 and 10: Anna and Ben (shots 07 to 09);
//                             "anna" or "ben" takes one person's shots
//   node capture.mjs leave    step 13: deletes globex in the console
//                             (shot 10; clip 02-tenant-leaves)
//
// Needs: oc signed in to the cluster as an administrator; the sessions of
// Anna and Ben from signin.mjs (for "people"). Screenshots go to
// ../screenshots, clips to ../clips.
import { chromium } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  contextOptions, grafanaAdminBackToMain, grafanaAdminState, grafanaSettle, highlight,
  mtoState, oc, pause, refreshUntil, savedSession, url,
} from './lib.mjs';
import { makeClip } from './clip.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(here, '..', 'screenshots');
const clips = path.join(here, '..', 'clips');
const raw = path.join(here, 'raw');
for (const d of [shots, clips, raw]) mkdirSync(d, { recursive: true });

const TENANT = 'globex';
const grafana = url.grafana();
const mto = url.mto();
const orgId = (name) => oc('-n', 'observability', 'get', 'grafanaorganization', name, '-o', 'jsonpath={.status.orgId}');
const shot = (page, file) => page.screenshot({ path: path.join(shots, file) });
const merge = (...states) => ({
  cookies: states.flatMap((s) => s.cookies),
  origins: states.flatMap((s) => s.origins),
});

// A context whose video becomes a clip. t() is seconds into the video.
async function recorded(browser, storageState) {
  const context = await browser.newContext({
    ...contextOptions(), storageState, recordVideo: { dir: raw, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  const t0 = Date.now();
  return { context, page, t: () => (Date.now() - t0) / 1000 };
}

async function finish(rec, name, waits) {
  const end = rec.t();
  const video = rec.page.video();
  await rec.context.close();
  const webm = path.join(raw, `${name}.webm`);
  await video.saveAs(webm);
  await video.delete();
  makeClip(webm, path.join(clips, name), { waits, speed: 10, end });
}

// --- Multi-Tenant Operator console ------------------------------------------

const tenantRow = (page) => page.getByRole('row').filter({ has: page.getByText(TENANT, { exact: true }) });

async function consoleTenants(page) {
  await page.goto(mto + '/tenants', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /create tenant/i }).waitFor({ timeout: 90000 });
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await pause(page, 1000);
}

const typeInto = async (locator, text) => {
  await locator.click();
  await locator.pressSequentially(text, { delay: 70 });
};

const next = (page) => page.getByRole('button', { name: 'Next', exact: true }).click();
const roleTab = (page, role) =>
  page.getByRole('tab', { name: role, exact: true }).or(page.getByRole('button', { name: role, exact: true })).first();

// Fills the Create Tenant form as step 6 says, and takes shot 01 on the way.
async function createTenant(page) {
  await page.getByRole('button', { name: 'Create Tenant', exact: true }).click();
  await pause(page);
  // Overview: the name; the quota small is the first one, and is preselected.
  await typeInto(page.getByPlaceholder('Enter tenant name'), TENANT);
  const quota = page.getByRole('combobox').first();
  if ((await quota.innerText()).trim() !== 'small') {
    await quota.click();
    await page.getByRole('option', { name: 'small', exact: true }).click();
  }
  await pause(page);
  await next(page);
  await pause(page);
  // Access Control: a tab per role; a group in each, added with Enter.
  for (const role of ['Owners', 'Editors', 'Viewers']) {
    await roleTab(page, role).click();
    await pause(page, 600);
    const box = page.getByPlaceholder('Enter group and press +');
    await typeInto(box, `${TENANT}-${role.toLowerCase()}`);
    await box.press('Enter');
    await pause(page, 800);
  }
  // Shot 01: the Editors tab, the role Anna and Ben have.
  await roleTab(page, 'Editors').click();
  await page.getByText(`${TENANT}-editors`, { exact: true }).waitFor();
  await highlight(roleTab(page, 'Editors'));
  await highlight(page.getByText(`${TENANT}-editors`, { exact: true }).locator('xpath=..'));
  await pause(page, 800);
  await shot(page, '01-mto-console-access-control.png');
  await clearHighlights(page);
  await next(page);
  await pause(page);
  // Namespace: dev, with the tenant prefix.
  const prefix = page.getByPlaceholder('Enter prefix and press +');
  await typeInto(prefix, 'dev');
  // The console checks that the namespace is free; + works only after that.
  await page.getByText(`Namespace ${TENANT}-dev is available`).waitFor({ timeout: 30000 });
  await prefix.press('Enter');
  await page.getByText(`${TENANT}-dev`, { exact: true }).waitFor({ timeout: 10000 });
  await pause(page, 1500);
  // YAML: the Tenant the console will create.
  await next(page);
  await pause(page, 3000);
  // The form's last button has the same name as the page's.
  await page.getByRole('button', { name: 'Create Tenant', exact: true }).last().click();
}

// Reload until `row` is gone. `loaded` is a row that is always there: a
// half-loaded page shows neither, and must not count as "gone".
async function untilGone(page, row, loaded, each, timeout = 600000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    await loaded.first().waitFor({ timeout: 60000 });
    await pause(page, 500);
    if (!(await row.first().isVisible())) return;
    await each?.();
    if (Date.now() > deadline) throw new Error(`never went: ${row}`);
    await page.waitForTimeout(3000);
    await page.reload({ waitUntil: 'domcontentloaded' });
  }
}

const expectEnabled = async (button) => {
  await button.waitFor({ timeout: 30000 });
  for (let i = 0; i < 30 && !(await button.isEnabled()); i++) await button.page().waitForTimeout(500);
  if (!(await button.isEnabled())) throw new Error(`${button} stays disabled`);
};

const clearHighlights = (page) => page.evaluate(() => {
  for (const el of document.querySelectorAll('[style*="outline"]')) el.style.outline = '';
});

// --- Grafana ------------------------------------------------------------------

const orgRow = (page, name) => page.getByRole('row').filter({ has: page.getByRole('cell', { name, exact: true }) });

async function grafanaOrgs(page) {
  await page.goto(grafana + '/admin/orgs', { waitUntil: 'domcontentloaded' });
  await orgRow(page, 'Main Org.').waitFor({ timeout: 60000 });
  await grafanaSettle(page);
}

// --- the parts ------------------------------------------------------------------

async function create(browser) {
  if (oc('get', 'tenants.tenantoperator.stakater.com', '-o', 'name').split('\n').includes(`tenant.tenantoperator.stakater.com/${TENANT}`)) {
    throw new Error(`${TENANT} exists already: the clip needs a real "before"`);
  }
  const state = merge(await mtoState(browser), await grafanaAdminState(browser));
  const rec = await recorded(browser, state);
  const { page } = rec;
  await consoleTenants(page);
  await pause(page, 2000);
  await createTenant(page);
  const row = tenantRow(page);
  await refreshUntil(page, row, { timeout: 60000 });
  await highlight(row.first());
  await pause(page, 3000);
  // Grafana: the organization appears on its own.
  await grafanaOrgs(page);
  const from = rec.t();
  await refreshUntil(page, orgRow(page, TENANT), { timeout: 300000, every: 3000 });
  const to = rec.t();
  await highlight(orgRow(page, TENANT));
  await pause(page, 4000);
  await finish(rec, '01-create-tenant', [{ from: from + 2, to: Math.max(from + 2, to - 1) }]);

  // Shot 02: both teams' organizations.
  const context = await browser.newContext({ ...contextOptions(), storageState: state });
  const p = await context.newPage();
  await grafanaOrgs(p);
  await highlight(orgRow(p, 'acme'));
  await highlight(orgRow(p, TENANT));
  await shot(p, '02-grafana-organizations.png');
  await context.close();
}

async function inside(browser) {
  const context = await browser.newContext({ ...contextOptions(), storageState: await grafanaAdminState(browser) });
  const page = await context.newPage();
  const id = orgId(TENANT);
  try {
    // Opening a page with ?orgId= switches the administrator's organization.
    await page.goto(`${grafana}/connections/datasources?orgId=${id}`, { waitUntil: 'domcontentloaded' });
    for (const name of ['Loki', 'Mimir', 'Tempo']) await page.getByRole('link', { name, exact: true }).first().waitFor({ timeout: 60000 });
    await grafanaSettle(page);
    for (const name of ['Loki', 'Mimir', 'Tempo']) {
      // The card inside the list item: it covers the item's own outline.
      const item = page.getByRole('listitem').filter({ has: page.getByRole('link', { name, exact: true }) }).first();
      await highlight(item.locator('xpath=./*[1]'), { inside: true });
    }
    await shot(page, '03-grafana-globex-datasources.png');

    await page.goto(`${grafana}/connections/datasources/edit/loki?orgId=${id}`, { waitUntil: 'domcontentloaded' });
    const lokiUrl = page.locator(`input[value$="/api/logs/v1/${TENANT}/"]`).first();
    await lokiUrl.waitFor({ timeout: 60000 });
    await grafanaSettle(page);
    // The field is narrower than the URL: show its end, where the team is.
    await lokiUrl.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
    await highlight(lokiUrl);
    await shot(page, '04-grafana-globex-loki.png');

    await page.goto(`${grafana}/connections/datasources/edit/mimir?orgId=${id}`, { waitUntil: 'domcontentloaded' });
    const header = page.locator('input[value="X-Scope-OrgID"]').first();
    await header.waitFor({ timeout: 60000 });
    await grafanaSettle(page);
    await highlight(header.locator('xpath=ancestor::*[.//button or .//input[@type="password"] or .//*[contains(text(),"onfigured")]][1]'));
    await shot(page, '05-grafana-globex-mimir-header.png');

    await page.goto(`${grafana}/dashboards?orgId=${id}`, { waitUntil: 'domcontentloaded' });
    const folder = page.getByRole('row').filter({ has: page.getByText('Standard', { exact: true }) }).first();
    await folder.waitFor({ timeout: 60000 });
    await folder.getByRole('button').first().click();
    await page.getByText('Application logs', { exact: true }).waitFor({ timeout: 30000 });
    await grafanaSettle(page);
    await highlight(folder, { inside: true });
    await shot(page, '06-grafana-globex-standard.png');
  } finally {
    await grafanaAdminBackToMain(page);
    await context.close();
  }
}

async function person(browser, who, apps, file, extra) {
  const context = await browser.newContext({ ...contextOptions(), storageState: savedSession(who) });
  const page = await context.newPage();
  await extra?.(page);
  // The dashboard as the person finds it: by its title, in their organization.
  const found = await page.request.get(`${grafana}/api/search?type=dash-db&query=${encodeURIComponent('Application logs')}`).then((r) => r.json());
  const dash = found.find((d) => d.title === 'Application logs');
  if (!dash) throw new Error(`${who} finds no dashboard Application logs`);
  await page.goto(grafana + dash.url, { waitUntil: 'domcontentloaded' });
  for (const app of apps) await page.getByText(app, { exact: true }).first().waitFor({ timeout: 90000 });
  await grafanaSettle(page);
  await pause(page, 3000);
  const legend = page.locator('[class*="LegendList"], [class*="viz-legend"], [data-testid*="legend"]').first();
  await highlight(legend);
  await shot(page, file);
  await context.close();
}

async function anna(browser) {
  // Anna's profile: the organizations she belongs to.
  const context = await browser.newContext({ ...contextOptions(), storageState: savedSession('anna') });
  const page = await context.newPage();
  await page.goto(`${grafana}/profile`, { waitUntil: 'domcontentloaded' });
  const row = orgRow(page, 'acme');
  await row.waitFor({ timeout: 60000 });
  await grafanaSettle(page);
  await highlight(row, { inside: true });
  await shot(page, '07-grafana-anna-profile.png');
  await context.close();
  await person(browser, 'anna', ['checkout', 'payments'], '08-grafana-anna-logs.png');
}

async function ben(browser) {
  await person(browser, 'ben', ['shipping', 'tracking'], '09-grafana-ben-logs.png', async (p) => {
    // Step 10: Ben asks for acme's organization by number.
    await p.goto(`${grafana}/?orgId=${orgId('acme')}`, { waitUntil: 'domcontentloaded' });
    await grafanaSettle(p);
    await pause(p, 3000);
    const me = await p.request.get(`${grafana}/api/user`).then((r) => r.json());
    const shown = (await p.locator('main, body').first().innerText()).replace(/\s+/g, ' ').slice(0, 300);
    console.log(`Ben asked for acme's organization; he is in organization ${me.orgId} (${TENANT} is ${orgId(TENANT)}). Page: ${shown}`);
    if (process.env.DEBUG_DIR) await p.screenshot({ path: path.join(process.env.DEBUG_DIR, 'ben-orgid.png') });
  });
}

const people = async (browser) => { await anna(browser); await ben(browser); };

async function leave(browser) {
  const state = merge(await mtoState(browser), await grafanaAdminState(browser));
  const rec = await recorded(browser, state);
  const { page } = rec;
  await consoleTenants(page);
  const row = tenantRow(page).first();
  await row.waitFor({ timeout: 60000 });
  await pause(page, 2000);
  // The row's only button is its menu: Edit, Delete.
  await row.getByRole('button').last().click();
  await pause(page, 800);
  await page.getByRole('menuitem', { name: 'Delete', exact: true }).click();
  const dialog = page.getByRole('dialog').or(page.getByRole('alertdialog')).last();
  await dialog.waitFor({ timeout: 30000 });
  // The console asks for the tenant's name before Delete Tenant works.
  const name = dialog.getByPlaceholder('Type tenant name to confirm');
  await typeInto(name, TENANT);
  const confirm = dialog.getByRole('button', { name: 'Delete Tenant', exact: true });
  await expectEnabled(confirm);
  // Without focus, the field loses the console's own orange ring, which looks like a highlight.
  await name.evaluate((el) => el.blur());
  await pause(page, 1000);
  await highlight(name);
  await highlight(confirm);
  await shot(page, '10-mto-console-delete-tenant.png');
  await pause(page, 1500);
  await confirm.click();
  await pause(page, 3000);
  // The console does not drop the row on its own: reload until it goes.
  await untilGone(page, tenantRow(page), page.getByRole('row').filter({ has: page.getByText('acme', { exact: true }) }));
  // The search box shows only once the list has loaded.
  await page.getByPlaceholder('Search tenants...').waitFor();
  console.log(`console: ${TENANT}'s row is gone at ${rec.t().toFixed(1)}s`);
  await pause(page, 4000);
  // Grafana: the organization goes too.
  await grafanaOrgs(page);
  console.log(`grafana: the list is open at ${rec.t().toFixed(1)}s`);
  if (await orgRow(page, TENANT).isVisible()) await highlight(orgRow(page, TENANT));
  await pause(page, 2000);
  const from = rec.t();
  await untilGone(page, orgRow(page, TENANT), orgRow(page, 'acme'), async () => {
    if (await orgRow(page, TENANT).isVisible()) await highlight(orgRow(page, TENANT));
  });
  const to = rec.t();
  console.log(`grafana: ${TENANT}'s organization is gone at ${to.toFixed(1)}s`);
  await pause(page, 4000);
  await finish(rec, '02-tenant-leaves', [{ from: from + 1, to: Math.max(from + 1, to - 1) }]);
}

const parts = { create, inside, anna, ben, people, leave };
const part = parts[process.argv[2]];
if (!part) throw new Error(`usage: node capture.mjs ${Object.keys(parts).join('|')}`);
const browser = await chromium.launch();
try {
  await part(browser);
} finally {
  await browser.close();
  rmSync(raw, { recursive: true, force: true });
}
