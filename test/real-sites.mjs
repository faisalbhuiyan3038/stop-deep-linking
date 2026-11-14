// Visits real sites as an Android phone, taps their "Open in app" buttons, and
// compares app-launch attempts with and without the extension.
//   node test/real-sites.mjs [--browser=chromium] [--baseline]
import { launch, extLog } from './run.mjs';

const argv = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const BASELINE = !!argv.baseline;

const SITES = [
  'https://www.reddit.com/r/Android/',
  'https://m.youtube.com/watch?v=jNQXAC9IVRw',
  'https://www.pinterest.com/pin/1196337398929993/',
  'https://www.tiktok.com/@tiktok',
  'https://www.instagram.com/instagram/',
  'https://x.com/X',
  'https://www.linkedin.com/company/linkedin/',
  'https://www.quora.com/',
  'https://medium.com/',
  'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
  'https://www.amazon.com/dp/B08N5WRWNW',
  'https://www.aliexpress.com/',
  'https://www.threads.com/@threads',
  'https://www.facebook.com/facebook',
  'https://maps.google.com/',
  'https://www.google.com/maps/place/Eiffel+Tower',
];
const BUTTON_TEXT = /^(open( in)?( the)? app|use (the )?app|get the app|open app|continue in app|view in app|open in .* app|switch to the app|open)$/i;
const WEB = /^(https?|about|data|blob|chrome-extension|chrome|edge|vivaldi|devtools|ws|wss):/i;

const b = await launch(argv.browser || 'chromium', { withExtension: !BASELINE });
if (!BASELINE && !b.sw) { console.log('extension did not load'); process.exit(1); }
console.log(`real sites, ${argv.browser || 'chromium'} ${b.ctx.browser()?.version() ?? ''} ${BASELINE ? '(baseline, NO extension)' : '(with extension)'}\n`);
const rows = [];
for (const site of SITES.filter((s) => !argv.only || s.includes(argv.only))) {
  b.attempts.length = 0;
  const before = (await extLog(b.sw)).length;
  const page = await b.ctx.newPage();
  const popups = [];
  b.ctx.on('page', (p) => popups.push(p));
  let status = 'ok', title = '';
  try {
    const res = await page.goto(site, { waitUntil: 'domcontentloaded', timeout: 30000 });
    status = String(res?.status() ?? '?');
    await page.waitForTimeout(4000);
    // tap anything that offers to open the native app
    const handles = await page.$$('a, button, [role=button]');
    let tapped = 0;
    for (const h of handles) {
      if (tapped >= 2) break;
      const t = ((await h.innerText().catch(() => '')) || '').trim().replace(/\s+/g, ' ');
      if (!BUTTON_TEXT.test(t) || !(await h.isVisible().catch(() => false))) continue;
      await h.tap({ timeout: 2000 }).catch(() => h.click({ timeout: 2000 }).catch(() => {}));
      tapped++;
      await page.waitForTimeout(2000);
    }
    status += tapped ? ` tapped=${tapped}` : '';
    title = (await page.title().catch(() => '')).slice(0, 40);
  } catch (e) { status = 'ERR ' + e.message.split('\n')[0].slice(0, 50); }
  const log = (await extLog(b.sw)).slice(0, (await extLog(b.sw)).length - before);
  const leaked = b.attempts.filter((u) => !WEB.test(u));
  const extPages = popups.filter((p) => !WEB.test(p.url()));
  rows.push({ site, status, title, leaked: leaked.length, blocked: log.length, sample: (leaked[0] || log[0]?.url || '').slice(0, 70) });
  for (const p of popups) await p.close().catch(() => {});
  await page.close().catch(() => {});
  b.ctx.removeAllListeners('page');
  const r = rows.at(-1);
  console.log(`${new URL(site).hostname.padEnd(22)} ${String(r.status).padEnd(14)} launches=${r.leaked} blocked=${r.blocked} ${r.sample}${extPages.length ? ' [ext popup]' : ''}`);
}
await b.close();
const leaks = rows.reduce((n, r) => n + r.leaked, 0), blocks = rows.reduce((n, r) => n + r.blocked, 0);
console.log(`\nTotal app-launch attempts reaching the browser: ${leaks}; blocked by extension: ${blocks}`);
process.exit(!BASELINE && leaks ? 1 : 0);
