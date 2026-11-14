// Raw Chrome DevTools Protocol test driver for browsers Playwright can't drive
// (Vivaldi's tab strip is itself a web UI). Same cases as run.mjs.
//   node test/cdp-run.mjs [--exe=path\to\browser.exe] [--baseline]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { start, CASES } from './server.mjs';

const argv = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const EXE = argv.exe || path.join(process.env.LOCALAPPDATA, 'Vivaldi\\Application\\vivaldi.exe');
const EXT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../extension');
const BASELINE = !!argv.baseline;
const WEB = /^(https?|about|data|blob|chrome-extension|chrome|edge|vivaldi|devtools|ws|wss):/i;
const PHONE = { width: 412, height: 839, deviceScaleFactor: 2.625, mobile: true };
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Mobile Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- tiny CDP client (flattened sessions) ----
class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = []; ws.onmessage = (m) => this.onMsg(JSON.parse(m.data)); }
  static async connect(url) { const ws = new WebSocket(url); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); return new CDP(ws); }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((res, rej) => { this.pending.set(id, { res, rej }); setTimeout(() => { if (this.pending.delete(id)) rej(new Error('timeout ' + method)); }, 15000); });
  }
  onMsg(m) {
    if (m.id) { const p = this.pending.get(m.id); if (p) { this.pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } return; }
    for (const h of this.handlers) h(m);
  }
  on(fn) { this.handlers.push(fn); }
}

const dir = mkdtempSync(path.join(tmpdir(), 'sdl-cdp-'));
const port = 9300 + Math.floor(Math.random() * 500);
const extArgs = BASELINE ? [] : [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`];
const proc = spawn(EXE, [`--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', ...extArgs, 'about:blank'], { stdio: 'ignore' });

let ver;
for (let i = 0; i < 60 && !ver; i++) { await sleep(500); ver = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null); }
const cdp = await CDP.connect(ver.webSocketDebuggerUrl);
console.log(`\n## ${ver.Browser} via raw CDP ${BASELINE ? '(baseline, NO extension)' : ''}`);

// Watch every page / iframe / popup for app-scheme requests.
const attempts = [];
const sessions = new Map(); // sessionId -> targetInfo
cdp.on(async (m) => {
  if (m.method === 'Target.attachedToTarget') {
    const s = m.params.sessionId; sessions.set(s, m.params.targetInfo);
    if (['page', 'iframe'].includes(m.params.targetInfo.type)) {
      await cdp.send('Network.enable', {}, s).catch(() => {});
      await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, s).catch(() => {});
    }
    await cdp.send('Runtime.runIfWaitingForDebugger', {}, s).catch(() => {});
  }
  if (m.method === 'Network.requestWillBeSent' && !WEB.test(m.params.request.url)) attempts.push(m.params.request.url);
  if (m.method === 'Target.targetCreated' && m.params.targetInfo.type === 'page' && m.params.targetInfo.openerId) popups.push(m.params.targetInfo.targetId);
});
const popups = [];
await cdp.send('Target.setDiscoverTargets', { discover: true });
await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });

// Extension service worker (for the block log).
let swSession = null;
if (!BASELINE) {
  for (let i = 0; i < 30 && !swSession; i++) {
    const { targetInfos } = await cdp.send('Target.getTargets');
    const sw = targetInfos.find((t) => t.type === 'service_worker' && t.url.endsWith('/src/background.js'));
    if (sw) swSession = (await cdp.send('Target.attachToTarget', { targetId: sw.targetId, flatten: true })).sessionId;
    else await sleep(500);
  }
  if (!swSession) { console.log('extension did not load'); finish(1); }
}
const swEval = async (expr) => {
  const r = await cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, swSession);
  if (r.exceptionDetails) throw new Error('SW eval: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
  return r.result.value;
};
const extLog = async () => (swSession ? (await swEval(`chrome.storage.session.get('log').then(r => r.log || [])`)) : []);

// Vivaldi hosts tabs inside its own UI, and tabs made with Target.createTarget don't
// answer; so reuse the browser's first real tab for every case.
let tab = null;
async function newTab(url = 'about:blank') {
  if (!tab) {
    const { targetInfos } = await cdp.send('Target.getTargets');
    const t = targetInfos.find((x) => x.type === 'page' && !x.url.startsWith('chrome-extension://'));
    let s = [...sessions].find(([, i]) => i.targetId === t.targetId)?.[0];
    if (!s) {
      s = (await cdp.send('Target.attachToTarget', { targetId: t.targetId, flatten: true })).sessionId;
      sessions.set(s, t);
      await cdp.send('Network.enable', {}, s);
      await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, s);
    }
    // best effort: Vivaldi's embedded tabs ignore some emulation commands
    const tryCmd = (m, p) => Promise.race([cdp.send(m, p, s).then(() => true, () => false), sleep(2000).then(() => false)]);
    const em = [
      await tryCmd('Emulation.setUserAgentOverride', { userAgent: UA }),
      await tryCmd('Emulation.setTouchEmulationEnabled', { enabled: true }),
      await tryCmd('Emulation.setDeviceMetricsOverride', PHONE),
    ];
    console.log(`emulation (ua, touch, metrics): ${em.join(', ')}`);
    await tryCmd('Page.enable', {});
    tab = { targetId: t.targetId, s };
  }
  await cdp.send('Page.navigate', { url: 'about:blank' }, tab.s).catch(() => {});
  await sleep(200);
  attempts.length = 0;
  if (url !== 'about:blank') await cdp.send('Page.navigate', { url }, tab.s).catch(() => {});
  return tab;
}
const evalIn = async (s, expr) => (await cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true }, s).catch(() => ({ result: {} }))).result.value;
// Input events don't get acked while the browser shows its own "Open app?" dialog
// (baseline runs), so don't wait on them.
const tap = async (s, x, y) => {
  const fire = (m, p) => Promise.race([cdp.send(m, p, s).catch(() => {}), sleep(3000)]);
  await fire('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await fire('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
const closeTab = async () => {};

const srv = await start();
const base = `http://127.0.0.1:${srv.port}`;
const results = [];
for (const [id, c] of Object.entries(CASES)) {
  if (c.internal || c.route || c.native) continue; // app-link routing cases are covered by run.mjs
  const before = (await extLog()).length;
  attempts.length = 0; popups.length = 0;
  const t = await newTab(`${base}/case/${id}`);
  await sleep(800);
  if (c.click) {
    const r = await evalIn(t.s, `(() => { const r = document.querySelector(${JSON.stringify(c.click)}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    if (r) await tap(t.s, r.x, r.y);
  }
  await sleep(id === 'delayed-redirect' ? 2600 : 1500);
  const url = await evalIn(t.s, 'location.href') || '';
  const logged = (await extLog()).slice(0, (await extLog()).length - before);
  const launched = c.expect ? attempts.some((u) => u.includes(c.expect)) : false;
  const navigated = c.navigatesTo ? url.includes(c.navigatesTo) : null;
  for (const p of popups) await cdp.send('Target.closeTarget', { targetId: p }).catch(() => {});
  await closeTab(t);
  let pass, note;
  if (BASELINE) { pass = c.navigatesTo ? navigated : launched; note = launched ? 'app launch attempted' : c.navigatesTo ? `navigated=${navigated}` : 'browser itself did not attempt launch'; }
  else if (c.allowed) { pass = (c.navigatesTo ? navigated : launched) && !logged.length; note = c.navigatesTo ? `navigated=${navigated}` : `allowed=${launched}`; }
  else { pass = !launched && (logged.length > 0 || url.includes('/blocked.html')); note = launched ? 'LEAKED ' + attempts[0] : `blocked via ${logged.map((l) => l.vector).join(',') || 'redirect page'}`; }
  results.push({ id, pass, note });
}

if (!BASELINE) {
  // "Ask" prompt: tap "Open in browser" and "Open app" (3 equal buttons, closed shadow root)
  for (const [label, idx] of [['web', 1], ['open', 2]]) {
    attempts.length = 0;
    const t = await newTab(`${base}/case/location-href`);
    await sleep(1200);
    const box = await evalIn(t.s, `(() => { const h = document.querySelector('stop-deep-linking'); if (!h) return null; const r = h.getBoundingClientRect(); return { y: r.bottom }; })()`);
    if (box) {
      const cw = Math.min(520, PHONE.width - 24), left = (PHONE.width - cw) / 2 + 16, bw = (cw - 48) / 3;
      await tap(t.s, left + idx * (bw + 8) + bw / 2, box.y - 12 - 14 - 22);
    }
    await sleep(1500);
    const url = await evalIn(t.s, 'location.href') || '';
    const ok = label === 'web' ? url.startsWith('https://example.com/fallback') : attempts.some((u) => u.startsWith('intent://scan'));
    results.push({ id: `prompt:${label}`, pass: !!box && ok, note: box ? `url=${url.slice(0, 50)} attempts=${attempts.length}` : 'prompt not shown' });
    await closeTab(t);
  }
}

for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id.padEnd(20)} ${r.note}`);
const failed = results.filter((r) => !r.pass).length;
console.log(`-- ${results.length - failed}/${results.length} passed`);
srv.close();
finish(failed ? 1 : 0);

async function finish(code) {
  try { await cdp.send('Browser.close'); } catch {}
  await sleep(1500);
  try { proc.kill(); } catch {}
  try { rmSync(dir, { recursive: true, force: true }); } catch {}
  process.exit(code);
}
