// Saves a person's Grafana session, so the captures can show Grafana as they
// see it. It opens a browser window on Grafana, which sends you to Dex: sign
// in there as that person. You type the password; the script never sees it.
//
//   node signin.mjs anna ben     # one window after the other
//
// It first waits until Grafana answers, so it can start before your
// connection to the cluster's apps is up.
import { chromium } from 'playwright';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { contextOptions, sessionFile, url } from './lib.mjs';

const people = process.argv.slice(2);
if (!people.length) throw new Error('usage: node signin.mjs <person> [<person> ...], such as anna ben');
const base = url.grafana();

for (let i = 0; ; i++) {
  const up = await fetch(base + '/api/health').then((r) => r.ok, () => false);
  if (up) break;
  if (i === 0) console.log(`Waiting for ${base} to answer...`);
  if (i > 360) throw new Error(`${base} never answered`);
  await new Promise((r) => setTimeout(r, 5000));
}

const browser = await chromium.launch({ headless: false });
for (const who of people) {
  const context = await browser.newContext({ ...contextOptions(), deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(base + '/').catch(() => {});
  console.log(`Sign in as ${who}@example.com in the browser window (10 minutes at most).`);
  const deadline = Date.now() + 600000;
  for (;;) {
    if (Date.now() > deadline) throw new Error(`${who} did not sign in within 10 minutes`);
    await page.waitForTimeout(2000);
    if (!page.url().startsWith(base) || new URL(page.url()).pathname.startsWith('/login')) continue;
    const me = await page.request.get(base + '/api/user').then((r) => (r.ok() ? r.json() : null), () => null);
    if (me?.email === `${who}@example.com`) break;
  }
  const file = sessionFile(who);
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  writeFileSync(file, JSON.stringify(await context.storageState()), { mode: 0o600 });
  chmodSync(file, 0o600);
  console.log(`Saved ${who}.`);
  await context.close();
}
await browser.close();
