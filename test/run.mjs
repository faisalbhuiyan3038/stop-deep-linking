// Real-browser test: loads the unpacked extension into Chromium-based browsers,
// emulates an Android phone, and runs every deep-link technique from server.mjs.
//   node test/run.mjs [--browsers=chromium,edge,vivaldi] [--baseline]
// --baseline runs WITHOUT the extension to prove each test case really launches an app.
import { chromium, devices } from 'playwright';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { start, CASES } from './server.mjs';

const EXT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../extension');
const argv = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const BASELINE = !!argv.baseline;
const BROWSERS = {
  chromium: process.env.CHROME || undefined,
  edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  vivaldi: path.join(process.env.LOCALAPPDATA || '', 'Vivaldi\\Application\\vivaldi.exe'),
};
const WEB = /^(https?|about|data|blob|chrome-extension|chrome|edge|vivaldi|devtools|ws|wss):/i;
const phone = devices['Pixel 7'];

// Vivaldi doesn't speak Playwright's --remote-debugging-pipe: start it with a port and attach.
async function launchOverCdp(exe, dir, args) {
  const { spawn } = await import('node:child_process');
  const port = 9300 + Math.floor(Math.random() * 500);
  const proc = spawn(exe, [`--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, ...args, 'about:blank'], { stdio: 'ignore' });
  let browser;
  for (let i = 0; i < 60 && !browser; i++) {
    await new Promise((r) => setTimeout(r, 500));
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => null);
  }
  if (!browser) { proc.kill(); throw new Error('CDP connect failed'); }
  const ctx = browser.contexts()[0];
  const close = ctx.close.bind(ctx);
  ctx.close = async () => { await browser.close().catch(() => {}); proc.kill(); await close().catch(() => {}); };
  ctx.browser = () => browser;
  return ctx;
}

export async function launch(name, { withExtension = true } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'sdl-'));
  const args = withExtension ? [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] : [];
  if (name === 'vivaldi') {
    const ctx = await launchOverCdp(BROWSERS[name], dir, [...args, '--no-first-run', '--no-default-browser-check']);
    // mobile emulation per page
    const orig = ctx.newPage.bind(ctx);
    ctx.newPage = async () => {
      const p = await orig();
      const s = await ctx.newCDPSession(p);
      await s.send('Emulation.setDeviceMetricsOverride', { ...phone.viewport, deviceScaleFactor: phone.deviceScaleFactor, mobile: true });
      await s.send('Emulation.setUserAgentOverride', { userAgent: phone.userAgent });
      await s.send('Emulation.setTouchEmulationEnabled', { enabled: true });
      return p;
    };
    let sw = null;
    if (withExtension) {
      for (let i = 0; i < 20 && !sw; i++) {
        sw = ctx.serviceWorkers().find((w) => w.url().includes('background.js')) || null;
        if (!sw) await new Promise((r) => setTimeout(r, 500));
      }
    }
    const attempts = [];
    ctx.on('request', (r) => { if (!WEB.test(r.url())) attempts.push(r.url()); });
    return { ctx, sw, attempts, close: async () => { await ctx.close(); await new Promise((r) => setTimeout(r, 1000)); rmSync(dir, { recursive: true, force: true }); } };
  }
  const ctx = await chromium.launchPersistentContext(dir, {
    headless: false,
    executablePath: BROWSERS[name],
    args: [...args, '--no-first-run', '--no-default-browser-check'],
    viewport: phone.viewport, userAgent: phone.userAgent, deviceScaleFactor: phone.deviceScaleFactor,
    isMobile: true, hasTouch: true,
  });
  let sw = null;
  if (withExtension) {
    sw = ctx.serviceWorkers().find((w) => w.url().startsWith('chrome-extension://')) ||
      await ctx.waitForEvent('serviceworker', { timeout: 10000 }).catch(() => null);
  }
  const attempts = [];
  ctx.on('request', (r) => { if (!WEB.test(r.url())) attempts.push(r.url()); });
  return { ctx, sw, attempts, close: async () => { await ctx.close(); rmSync(dir, { recursive: true, force: true }); } };
}

export const extLog = async (sw) => (sw ? (await sw.evaluate(() => chrome.storage.session.get('log'))).log || [] : []);
export const setSettings = (sw, s) => sw.evaluate((s) => chrome.storage.local.set(s), s);

// App-link cases: was the destination loaded by the browser (re-routed: no Referer,
// no renderer navigation) or by the page itself?
async function runAppLinkCase(b, base, otherBase, id, c) {
  const dest = (c.route || c.native).replace('OTHER', otherBase);
  const destAbs = dest.startsWith('/') || dest.startsWith('#') ? null : dest;
  const reqs = [];
  const onReq = (r) => { if (r.isNavigationRequest() && (destAbs ? r.url() === destAbs : r.url().endsWith(dest))) reqs.push(r); };
  b.ctx.on('request', onReq);
  const pages = [];
  const onPage = (p) => pages.push(p);
  b.ctx.on('page', onPage);
  let start = `${base}/case/${id}`;
  if (c.fakeOrigin) {
    // serve the case from the real site's origin (google.com, bing.com) so its click-tracker URL format is tested
    start = c.fakeOrigin + '/case-' + id;
    const b64 = Buffer.from(dest).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    await b.ctx.route(start, (r) => r.fulfill({ contentType: 'text/html', body: CASES[id].html.replaceAll('OTHER', otherBase).replace('BING64', 'a1' + b64) }));
  }
  const page = await b.ctx.newPage();
  pages.length = 0;
  await page.goto(start, { waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.waitForTimeout(500);
  if (c.click) await page.tap(c.click, { timeout: 3000 }).catch(() => page.click(c.click, { timeout: 3000 }).catch(() => {}));
  await page.waitForTimeout(1500);
  b.ctx.off('request', onReq);
  b.ctx.off('page', onPage);
  if (c.fakeOrigin) await b.ctx.unroute(start);
  const all = [page, ...pages];
  const landed = all.find((p) => (destAbs ? p.url() === destAbs : p.url().endsWith(dest)));
  const reached = c.title ? (await page.title()) === c.title : !!landed;
  // a page-initiated navigation carries a referrer; a browser-initiated load does not
  const referrer = landed && !c.title && !dest.startsWith('#') ? await landed.evaluate(() => document.referrer).catch(() => null) : null;
  const req = referrer !== null ? reqs[0] || {} : null;
  const byBrowser = referrer === '';
  for (const p of all) await p.close().catch(() => {});
  let pass, note;
  if (BASELINE) { pass = reached; note = `reached=${reached} loadedBy=${req ? (byBrowser ? 'browser' : 'page') : 'n/a'}`; }
  else if (c.route) { pass = reached && byBrowser && (!c.newTab || pages.length === 1); note = `reached=${reached} loadedBy=${byBrowser ? 'browser (app-link safe)' : 'PAGE (app could open)'}${c.newTab ? ` tabs=${pages.length}` : ''}`; }
  else { pass = reached && (!req || !byBrowser); note = `reached=${reached} left to page${req && byBrowser ? ' — WRONGLY re-routed' : ''}`; }
  return { id, pass, note };
}

async function runCase(b, base, id, c) {
  if (c.route || c.native) return runAppLinkCase(b, base, base.replace('127.0.0.1', 'localhost').replace(/:\d+$/, ':' + b.port2), id, c);
  const before = (await extLog(b.sw)).length;
  b.attempts.length = 0;
  const page = await b.ctx.newPage();
  const popups = [];
  const onPage = (p) => popups.push(p);
  b.ctx.on('page', onPage);
  await page.goto(`${base}/case/${id}`, { waitUntil: 'commit' }).catch(() => {});
  await page.waitForLoadState('domcontentloaded').catch(() => {});
  if (c.click) { await page.waitForTimeout(300); await page.tap(c.click, { timeout: 3000 }).catch(() => page.click(c.click, { timeout: 3000 }).catch(() => {})); }
  await page.waitForTimeout(id === 'delayed-redirect' ? 2600 : 1500);

  const launched = c.expect ? b.attempts.some((u) => u.includes(c.expect)) : false;
  const logged = (await extLog(b.sw)).slice(0, (await extLog(b.sw)).length - before);
  const url = page.url();
  const navigated = c.navigatesTo ? url.includes(c.navigatesTo) : null;
  const promptShown = await page.evaluate(() => !!document.querySelector('stop-deep-linking')).catch(() => false);
  b.ctx.off('page', onPage);
  for (const p of popups) await p.close().catch(() => {});
  await page.close().catch(() => {});

  let pass, note;
  if (BASELINE) {
    pass = c.allowed ? (c.navigatesTo ? navigated : launched) : launched;
    note = launched ? 'app launch attempted' : c.navigatesTo ? (navigated ? 'navigated' : 'did not navigate') : 'browser itself did not attempt launch';
  } else if (c.allowed) {
    pass = c.navigatesTo ? navigated && logged.length === 0 : launched && logged.length === 0;
    note = c.navigatesTo ? `navigated=${navigated}` : `allowed=${launched}`;
  } else {
    const blockedPage = url.includes('/blocked.html');
    pass = !launched && (logged.length > 0 || blockedPage);
    note = launched ? 'LEAKED: ' + b.attempts.find((u) => u.includes(c.expect)) : `blocked via ${logged.map((l) => l.vector).join(',') || 'redirect page'}${promptShown ? ' +prompt' : ''}${popups.length ? ` popups=${popups.length}` : ''}`;
  }
  return { id, pass, note };
}

// "Ask" prompt interaction: tap Open in browser / Open app / Always allow inside the closed shadow root.
async function promptFlows(b, base) {
  const out = [];
  const btn = async (page, label) => {
    // closed shadow DOM is invisible to the page (and to Playwright selectors), so tap by position
    // card: max 520px wide, 12px side margin, 16px padding; 3 equal buttons, 8px gaps
    const box = await page.locator('stop-deep-linking').boundingBox();
    const vw = phone.viewport.width, cw = Math.min(520, vw - 24), left = (vw - cw) / 2 + 16;
    const bw = (cw - 32 - 16) / 3, i = ['allow', 'web', 'open'].indexOf(label);
    await page.screenshot({ path: `test/out/prompt-${label}.png` });
    await page.touchscreen.tap(left + i * (bw + 8) + bw / 2, box.y + box.height - 12 - 14 - 22);
  };
  for (const [label, check] of [
    ['web', (p) => p.url().startsWith('https://example.com/fallback')],
    ['open', () => b.attempts.some((u) => u.startsWith('intent://scan'))],
  ]) {
    b.attempts.length = 0;
    const page = await b.ctx.newPage();
    await page.goto(`${base}/case/location-href`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    const shown = await page.locator('stop-deep-linking').isVisible().catch(() => false);
    if (shown) await btn(page, label);
    await page.waitForTimeout(1500);
    out.push({ id: `prompt:${label}`, pass: shown && check(page), note: shown ? `after tap url=${page.url().slice(0, 60)} attempts=${b.attempts.length}` : 'prompt not shown' });
    await page.close();
  }
  // allow-list: site allowed -> location-href goes through
  await setSettings(b.sw, { allowSites: ['127.0.0.1'] });
  b.attempts.length = 0;
  const page = await b.ctx.newPage();
  await page.goto(`${base}/case/location-href`, { waitUntil: 'commit' }).catch(() => {});
  await page.waitForTimeout(1500);
  out.push({ id: 'allowlisted-site', pass: b.attempts.some((u) => u.startsWith('intent://scan')), note: 'site on allow-list may open apps' });
  await page.close();
  await setSettings(b.sw, { allowSites: [], enabled: false });
  b.attempts.length = 0;
  const p2 = await b.ctx.newPage();
  await p2.goto(`${base}/case/location-replace`, { waitUntil: 'commit' }).catch(() => {});
  await p2.waitForTimeout(1500);
  out.push({ id: 'disabled-toggle', pass: b.attempts.some((u) => u.startsWith('market://')), note: 'protection off -> passes through' });
  await p2.close();
  await setSettings(b.sw, { enabled: true });
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { mkdirSync } = await import('node:fs');
  mkdirSync('test/out', { recursive: true });
  const srv = await start();
  const base = `http://127.0.0.1:${srv.port}`;
  const names = String(argv.browsers || 'chromium').split(',');
  let failed = 0;
  for (const name of names) {
    let b;
    try { b = await launch(name, { withExtension: !BASELINE }); } catch (e) { console.log(`\n## ${name}: could not launch (${e.message.split('\n')[0]})`); failed++; continue; }
    const version = b.ctx.browser()?.version() ?? '';
    console.log(`\n## ${name} ${version} ${BASELINE ? '(baseline, NO extension)' : ''}`);
    if (!BASELINE && !b.sw) { console.log('   extension did not load (browser ignores --load-extension)'); failed++; await b.close(); continue; }
    b.port2 = srv.port2;
    const results = [];
    for (const [id, c] of Object.entries(CASES)) if (!c.internal) results.push(await runCase(b, base, id, c));
    if (!BASELINE) results.push(...await promptFlows(b, base));
    for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id.padEnd(20)} ${r.note}`);
    const f = results.filter((r) => !r.pass).length;
    failed += f;
    console.log(`-- ${results.length - f}/${results.length} passed`);
    await b.close();
  }
  srv.close();
  process.exit(failed ? 1 : 0);
}
