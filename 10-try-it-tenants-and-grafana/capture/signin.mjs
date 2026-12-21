// Saves a person's Grafana session, so the captures can show Grafana as they
// see it. It opens a browser window on Grafana, which sends you to Dex: sign
// in there as that person. You type the password; the script never sees it.
//
//   node signin.mjs anna ben     # one window after the other
//
// It first waits until Grafana answers, so it can start before your
// connection to the cluster's apps is up.
import { chromium, request } from 'playwright';
import { contextOptions, saveSession, url } from './lib.mjs';

const people = process.argv.slice(2);
if (!people.length) throw new Error('usage: node signin.mjs <person> [<person> ...], such as anna ben');
const base = url.grafana();

// The same certificate rules as the browser, which accepts a self-signed router.
const probe = await request.newContext({ ignoreHTTPSErrors: true });
for (let i = 0; ; i++) {
  const why = await probe.get(base + '/api/health')
    .then((r) => (r.ok() ? '' : `HTTP ${r.status()}`), (e) => String(e.message).split('\n')[0]);
  if (!why) break;
  if (i === 0) console.log(`Waiting for ${base} to answer (${why})...`);
  if (i > 360) throw new Error(`${base} never answered: ${why}`);
  await new Promise((r) => setTimeout(r, 5000));
}
await probe.dispose();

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
    // A failed request's error lists the session cookie: it is not printed.
    const me = await page.request.get(base + '/api/user').then((r) => (r.ok() ? r.json() : null), () => null);
    if (me?.email === `${who}@example.com`) break;
  }
  await saveSession(who, context);
  console.log(`Saved ${who}.`);
  await context.close();
}
await browser.close();
