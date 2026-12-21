// Captures the tutorial's screenshots and clips, from a real run of its steps.
// Run each part when the tutorial reaches it:
//
//   node capture.mjs create   step 6: creates globex in the console
//                             (shot 01; clip 01-create-tenant)
//   node capture.mjs inside   steps 6 and 7: Grafana's organizations, and
//                             globex's organization (shots 02 to 06)
//   node capture.mjs people   steps 9 and 10: Anna and Ben (shots 07 to 09);
//                             "anna" or "ben" takes one person's shots
//   node capture.mjs leave    step 13: deletes globex in the console
//                             (shot 10; clip 02-tenant-leaves)
//
// Needs: oc signed in to the cluster as an administrator; the sessions of
// Anna and Ben from signin.mjs (for "people"). Screenshots go to
// ../screenshots, clips to ../clips.
import { chromium } from 'playwright';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  clearHighlights, contextOptions, firstLine, grafanaAdminAPI, grafanaAdminBackToMain, grafanaAdminState,
  grafanaSettle, highlight, mtoState, oc, pause, refreshUntil, saveSession, savedSession, url,
} from './lib.mjs';
import { checkClipTools, makeClip } from './clip.mjs';

const PARTS = ['create', 'inside', 'anna', 'ben', 'people', 'leave'];
if (!PARTS.includes(process.argv[2])) throw new Error(`usage: node capture.mjs ${PARTS.join('|')}`);

const here = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(here, '..', 'screenshots');
const clips = path.join(here, '..', 'clips');
for (const d of [shots, clips]) mkdirSync(d, { recursive: true });
// The browser's raw video and its cut points, outside the repository. Made
// by the first take, and kept, so a clip can be cut again without a new take.
let raw;

const TENANT = 'globex';
const grafana = url.grafana();
const mto = url.mto();
function orgId(name) {
  const id = oc('-n', 'observability', 'get', 'grafanaorganization', name, '-o', 'jsonpath={.status.orgId}');
  if (!/^\d+$/.test(id)) throw new Error(`${name} has no Grafana organization yet`);
  return id;
}
const shot = (page, file) => page.screenshot({ path: path.join(shots, file) });

// A person's API call. Grafana renews a session's token only on a page load:
// before that, an API call answers 401. So on a 401, load a page and try
// once more; a session that has expired still answers 401.
async function getJSON(page, p, who) {
  const get = () => page.request.get(grafana + p).catch(firstLine(`${who}: GET ${p}`));
  let r = await get();
  if (r.status() === 401) {
    await page.goto(grafana + '/', { waitUntil: 'domcontentloaded' });
    r = await get();
  }
  if (!r.ok()) throw new Error(`${who}: GET ${p}: HTTP ${r.status()}; run node signin.mjs ${who}`);
  await saveSession(who, page.context());
  return r.json();
}

// The organization a Grafana page shows. ?orgId= changes it for the page
// only: /api/user still names the person's own current organization.
const shownOrg = (page) => page.evaluate(() => String(window.grafanaBootData?.user?.orgId));

// Seconds into the take, logged, so a take that fails before its clip is
// cut can still be cut by hand with clip.mjs.
function mark(rec, what) {
  const t = rec.t();
  console.log(`${what} at ${t.toFixed(1)}s`);
  return t;
}
const merge = (...states) => ({
  cookies: states.flatMap((s) => s.cookies),
  origins: states.flatMap((s) => s.origins),
});

// A context whose video becomes a clip. t() is seconds into the video.
async function recorded(browser, storageState) {
  raw ??= mkdtempSync(path.join(os.tmpdir(), 'capture-'));
  const context = await browser.newContext({
    ...contextOptions(), storageState, recordVideo: { dir: raw, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  const t0 = Date.now();
  return { context, page, t: () => (Date.now() - t0) / 1000 };
}

async function finish(rec, name, start, waits) {
  const end = rec.t();
  const video = rec.page.video();
  await rec.context.close();
  const webm = path.join(raw, `${name}.webm`);
  await video.saveAs(webm);
  await video.delete();
  writeFileSync(path.join(raw, `${name}.json`), JSON.stringify({ start, waits, end }));
  makeClip(webm, path.join(clips, name), { waits, speed: 10, start, end });
}

// --- Multi-Tenant Operator console ------------------------------------------

const tenantRow = (page) => page.getByRole('row').filter({ has: page.getByText(TENANT, { exact: true }) });

async function consoleTenants(page) {
  await page.goto(mto + '/tenants', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /create tenant/i }).waitFor({ timeout: 90000 });
  // The list loads after the page: wait for a row that is always there.
  await page.getByRole('row').filter({ has: page.getByText('acme', { exact: true }) }).first().waitFor({ timeout: 90000 });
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
// half-loaded page shows neither, and must not count as "gone". A failed
// reload is tried again: the take can't be repeated.
async function untilGone(page, row, loaded, each, timeout = 600000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    if (await loaded.first().waitFor({ timeout: 60000 }).then(() => true, () => false)) {
      await pause(page, 500);
      if (!(await row.first().isVisible())) return;
      await each?.();
    } else {
      console.error('the page did not load, trying again');
    }
    if (Date.now() > deadline) throw new Error(`never went: ${row}`);
    await page.waitForTimeout(2000);
    await page.reload({ waitUntil: 'domcontentloaded' })
      .catch((e) => console.error(`reload failed, trying again: ${String(e.message).split('\n')[0]}`));
  }
}

const expectEnabled = async (button) => {
  await button.waitFor({ timeout: 30000 });
  for (let i = 0; i < 30 && !(await button.isEnabled()); i++) await button.page().waitForTimeout(500);
  if (!(await button.isEnabled())) throw new Error(`${button} stays disabled`);
};

// --- Grafana ------------------------------------------------------------------

const orgRow = (page, name) => page.getByRole('row').filter({ has: page.getByRole('cell', { name, exact: true }) });

// Runs inside the takes, after a click that can't be undone: a Grafana that
// doesn't answer for a while must not end the take.
async function grafanaOrgs(page, timeout = 600000) {
  const deadline = Date.now() + timeout;
  for (;;) {
    const why = await page.goto(grafana + '/admin/orgs', { waitUntil: 'domcontentloaded' })
      .then(() => orgRow(page, 'Main Org.').waitFor({ timeout: 30000 }))
      .then(() => '', (e) => String(e.message).split('\n')[0]);
    if (!why) break;
    if (Date.now() > deadline) throw new Error(`Grafana's organizations never opened: ${why}`);
    console.error(`Grafana's organizations did not open, trying again: ${why}`);
    await page.waitForTimeout(2000);
  }
  await grafanaSettle(page);
}

// The takes use acme's rows to know that a list has loaded.
const needAcme = () => orgId('acme');

// --- the parts ------------------------------------------------------------------

async function create(browser) {
  checkClipTools();
  needAcme();
  // The clip needs a real "before": no tenant, and nothing left of an earlier one.
  if (oc('get', 'tenants.tenantoperator.stakater.com', '-o', 'name').split('\n').includes(`tenant.tenantoperator.stakater.com/${TENANT}`)) {
    throw new Error(`${TENANT} exists already`);
  }
  if (oc('-n', 'observability', 'get', 'grafanaorganization', '-o', 'name').split('\n').some((n) => n.endsWith(`/${TENANT}`))) {
    throw new Error(`the GrafanaOrganization ${TENANT} is still there`);
  }
  const api = await grafanaAdminAPI(grafana);
  const left = await api.get(`/api/orgs/name/${TENANT}`).finally(() => api.dispose());
  if (left.status() !== 404) throw new Error(`Grafana still has an organization ${TENANT} (HTTP ${left.status()})`);
  const state = merge(await mtoState(browser), await grafanaAdminState(browser));
  const rec = await recorded(browser, state);
  const { page } = rec;
  await consoleTenants(page);
  const start = mark(rec, 'start');
  await pause(page, 2000);
  await createTenant(page);
  const row = tenantRow(page);
  await refreshUntil(page, row, { timeout: 60000 });
  await highlight(row.first());
  await pause(page, 3000);
  // Grafana: the organization appears on its own.
  await grafanaOrgs(page);
  const from = mark(rec, 'grafana: waiting');
  await refreshUntil(page, orgRow(page, TENANT), { timeout: 300000 });
  const to = mark(rec, `grafana: ${TENANT} is there`);
  await highlight(orgRow(page, TENANT));
  await pause(page, 4000);
  await finish(rec, '01-create-tenant', start, [{ from: from + 2, to: Math.max(from + 2, to - 1) }]);
}

async function inside(browser) {
  const context = await browser.newContext({ ...contextOptions(), storageState: await grafanaAdminState(browser) });
  const page = await context.newPage();
  const id = orgId(TENANT);
  let done = false;
  try {
    // Shot 02: both teams' organizations. Here, not in create, so it can be
    // taken again without a new tenant.
    await grafanaOrgs(page);
    await highlight(orgRow(page, 'acme'));
    await highlight(orgRow(page, TENANT));
    await shot(page, '02-grafana-organizations.png');

    // A page opened with ?orgId= shows that organization. Main Org. has data
    // sources with the same names, so check which organization the page is in.
    await page.goto(`${grafana}/connections/datasources?orgId=${id}`, { waitUntil: 'domcontentloaded' });
    const now = await shownOrg(page);
    if (now !== id) throw new Error(`Grafana shows organization ${now}, not ${TENANT} (${id})`);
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
    done = true;
  } finally {
    // After Ctrl-C the context is closed already, and the switch back must still run.
    await context.close().catch((e) => console.error(String(e.message).split('\n')[0]));
    // Grafana 13 shows ?orgId= without switching the administrator, but older
    // versions switch. Through the API, so it works after a failure or Ctrl-C
    // too. After a failure, its own error must not hide the first one.
    await grafanaAdminBackToMain(grafana).catch((e) => {
      if (done) throw e;
      console.error(e.message);
    });
  }
}

async function person(browser, who, apps, file) {
  const context = await browser.newContext({ ...contextOptions(), storageState: savedSession(who) });
  const page = await context.newPage();
  // The dashboard as the person finds it: by its title, in their organization.
  const found = await getJSON(page, `/api/search?type=dash-db&query=${encodeURIComponent('Application logs')}`, who);
  const dash = found.find((d) => d.title === 'Application logs');
  if (!dash) throw new Error(`${who} finds no dashboard Application logs`);
  await page.goto(grafana + dash.url, { waitUntil: 'domcontentloaded' });
  for (const app of apps) await page.getByText(app, { exact: true }).first().waitFor({ timeout: 90000 });
  await grafanaSettle(page);
  await pause(page, 3000);
  const legend = page.locator('[class*="LegendList"], [class*="viz-legend"], [data-testid*="legend"]')
    .filter({ hasText: apps[0] }).first();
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
  // The page load renewed her session; the next part opens it again.
  await saveSession('anna', context);
  await grafanaSettle(page);
  await highlight(row, { inside: true });
  await shot(page, '07-grafana-anna-profile.png');
  await context.close();
  await person(browser, 'anna', ['checkout', 'payments'], '08-grafana-anna-logs.png');
}

async function ben(browser) {
  // Step 10: Ben asks for acme's organization by number; Grafana answers Not found.
  const context = await browser.newContext({ ...contextOptions(), storageState: savedSession('ben') });
  const page = await context.newPage();
  await getJSON(page, '/api/user', 'ben');
  const acme = orgId('acme');
  await page.goto(`${grafana}/?orgId=${acme}`, { waitUntil: 'domcontentloaded' });
  await page.getByText('Not found').first().waitFor({ timeout: 30000 })
    .catch(() => { throw new Error('Ben asked for acme\'s organization, and Grafana did not answer Not found'); });
  if ((await shownOrg(page)) === acme) throw new Error('Grafana shows acme\'s organization to Ben');
  await context.close();
  console.log('Ben asked for acme\'s organization: Not found.');
  await person(browser, 'ben', ['shipping', 'tracking'], '09-grafana-ben-logs.png');
}

const people = async (browser) => { await anna(browser); await ben(browser); };

async function leave(browser) {
  checkClipTools();
  needAcme();
  const state = merge(await mtoState(browser), await grafanaAdminState(browser));
  const rec = await recorded(browser, state);
  const { page } = rec;
  await consoleTenants(page);
  const start = mark(rec, 'start');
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
  const gone = mark(rec, 'console: deleted');
  // untilGone calls this only right after it saw the row.
  await untilGone(page, tenantRow(page), page.getByRole('row').filter({ has: page.getByText('acme', { exact: true }) }),
    () => highlight(tenantRow(page).first()));
  const went = mark(rec, `console: ${TENANT}'s row is gone`);
  await pause(page, 4000);
  // Grafana: the organization goes too.
  await grafanaOrgs(page);
  mark(rec, 'grafana: the list is open');
  if (await orgRow(page, TENANT).isVisible()) await highlight(orgRow(page, TENANT));
  await pause(page, 2000);
  const from = mark(rec, 'grafana: waiting');
  await untilGone(page, orgRow(page, TENANT), orgRow(page, 'acme'), () => highlight(orgRow(page, TENANT).first()));
  const to = mark(rec, `grafana: ${TENANT}'s organization is gone`);
  await pause(page, 4000);
  await finish(rec, '02-tenant-leaves', start, [
    { from: gone + 1, to: Math.max(gone + 1, went - 1) },
    { from: from + 1, to: Math.max(from + 1, to - 1) },
  ]);
}

const part = { create, inside, anna, ben, people, leave }[process.argv[2]];
// Ctrl-C closes the browser, so each part's cleanup still runs. A second
// Ctrl-C must not cut the switch back to the main organization short.
const browser = await chromium.launch({ handleSIGINT: false });
let stopping = false;
process.on('SIGINT', () => {
  if (stopping) return console.error('Still cleaning up, such as switching the administrator back: please wait.');
  stopping = true;
  console.error('Stopping...');
  browser.close().catch((e) => console.error(e.message));
});
try {
  await part(browser);
} finally {
  await browser.close();
  if (raw && readdirSync(raw).length) console.error(`The raw video and its cut points are in ${raw}`);
  else if (raw) rmSync(raw, { recursive: true, force: true });
}
