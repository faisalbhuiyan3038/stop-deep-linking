// Minimal Chrome DevTools Protocol driver. It launches a Chromium build with the
// extension, attaches to every tab/popup/iframe *before* it runs (so the first
// navigation of a new tab is never missed), and records each navigation with the
// facts Android's ExternalNavigationHandler bases its decision on:
// renderer- vs browser-initiated, user gesture, server redirect, frame.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const EXT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../extension');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const PHONE = { width: 412, height: 839, deviceScaleFactor: 2.625, mobile: true };
export const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

class Client {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = new Set();
    ws.onmessage = (m) => this.onMsg(JSON.parse(m.data));
  }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    return new Client(ws);
  }
  send(method, params = {}, sessionId, timeout = 15000) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      setTimeout(() => { if (this.pending.delete(id)) rej(new Error('timeout ' + method)); }, timeout);
    });
  }
  onMsg(m) {
    if (m.id) {
      const p = this.pending.get(m.id);
      if (p) { this.pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
      return;
    }
    for (const h of this.handlers) h(m);
  }
  on(fn) { this.handlers.add(fn); return () => this.handlers.delete(fn); }
}

async function findExe(name) {
  if (name && name !== 'chromium' && existsSync(name)) return name;
  const known = {
    edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    vivaldi: path.join(process.env.LOCALAPPDATA || '', 'Vivaldi\\Application\\vivaldi.exe'),
  };
  if (known[name]) return known[name];
  // Branded Chrome ignores --load-extension since v137; Playwright's Chromium honours it.
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const { chromium } = await import('playwright');
  const exe = chromium.executablePath();
  // a preinstalled Playwright Chromium of another version (e.g. cloud containers)
  if (!existsSync(exe) && existsSync('/opt/pw-browsers/chromium')) return '/opt/pw-browsers/chromium';
  return exe;
}

/**
 * Launch a browser. Returns { cdp, nav, tabs, ext, close }.
 * hosts: hostnames (e.g. *.test) mapped to 127.0.0.1 so one local server can play many sites.
 */
export async function launch({ browser = 'chromium', withExtension = true, headless = true } = {}) {
  const exe = await findExe(browser);
  const dir = mkdtempSync(path.join(tmpdir(), 'sdl-'));
  const args = [
    '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check',
    '--host-resolver-rules=MAP *.test 127.0.0.1', '--disable-features=HttpsUpgrades,HttpsFirstModeV2ForTypedNavigations',
    ...(headless ? ['--headless=new'] : []),
    ...(process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : []),
    ...(withExtension ? [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] : []),
    'about:blank',
  ];
  const proc = spawn(exe, args, { stdio: 'ignore' });
  let wsUrl;
  for (let i = 0; i < 80 && !wsUrl; i++) {
    await sleep(250);
    try {
      const [port, p] = readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').trim().split('\n');
      wsUrl = `ws://127.0.0.1:${port}${p}`;
    } catch {}
  }
  if (!wsUrl) { proc.kill(); throw new Error('browser did not start: ' + exe); }
  const cdp = await Client.connect(wsUrl);
  const version = (await cdp.send('Browser.getVersion')).product;
  const nav = new NavRecorder();
  const tabs = new Map(); // targetId -> { sessionId, targetId, openerId, url }
  const sessionTarget = new Map(); // sessionId -> targetId

  cdp.on(async (m) => {
    const { method, params, sessionId } = m;
    if (method === 'Target.attachedToTarget') {
      const { sessionId: s, targetInfo: t } = params;
      sessionTarget.set(s, t.targetId);
      if (t.type === 'page' || t.type === 'iframe') {
        if (t.type === 'page' && !tabs.has(t.targetId)) tabs.set(t.targetId, { sessionId: s, targetId: t.targetId, openerId: t.openerId, url: t.url });
        const ok = (p) => p.catch(() => {});
        // Emulation commands may not answer while the target is paused, so they are
        // sent without waiting; Network/Page must be on before the first request.
        if (t.type === 'page') {
          ok(cdp.send('Emulation.setDeviceMetricsOverride', PHONE, s, 5000));
          ok(cdp.send('Emulation.setUserAgentOverride', { userAgent: UA }, s, 5000));
          ok(cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true }, s, 5000));
        }
        // Commands on one session run in order, so these take effect before the resume
        // below; awaiting them could deadlock (Page.enable waits for the paused target).
        ok(cdp.send('Network.enable', {}, s, 5000));
        ok(cdp.send('Page.enable', {}, s, 5000));
        ok(cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, s, 5000));
      }
      await cdp.send('Runtime.runIfWaitingForDebugger', {}, s).catch(() => {});
      return;
    }
    if (method === 'Target.targetInfoChanged' && tabs.has(params.targetInfo.targetId)) tabs.get(params.targetInfo.targetId).url = params.targetInfo.url;
    if (method === 'Target.targetDestroyed') tabs.delete(params.targetId);
    if (method === 'Target.detachedFromTarget') sessionTarget.delete(params.sessionId);
    if (sessionId) nav.onEvent(method, params, sessionTarget.get(sessionId), tabs);
  });
  await cdp.send('Target.setDiscoverTargets', { discover: true });
  await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });

  // Extension service worker
  let ext = null;
  if (withExtension) {
    for (let i = 0; i < 40 && !ext; i++) {
      const { targetInfos } = await cdp.send('Target.getTargets');
      const sw = targetInfos.find((t) => t.type === 'service_worker' && t.url.endsWith('/src/background.js'));
      if (sw) {
        const s = (await cdp.send('Target.attachToTarget', { targetId: sw.targetId, flatten: true })).sessionId;
        await cdp.send('Runtime.runIfWaitingForDebugger', {}, s).catch(() => {});
        const id = new URL(sw.url).host;
        ext = {
          id, origin: `chrome-extension://${id}`,
          eval: async (expr) => {
            const r = await cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, s);
            if (r.exceptionDetails) throw new Error('SW eval: ' + JSON.stringify(r.exceptionDetails).slice(0, 400));
            return r.result.value;
          },
        };
      } else await sleep(250);
    }
    if (!ext) { proc.kill(); throw new Error('extension did not load (this browser may ignore --load-extension)'); }
    await ext.eval('new Promise(r => setTimeout(r, 300))'); // onInstalled rule setup
  }

  const close = async () => {
    try { await cdp.send('Browser.close', {}, undefined, 3000); } catch {}
    await sleep(500);
    try { proc.kill(); } catch {}
    await sleep(300);
    try { rmSync(dir, { recursive: true, force: true }); } catch {}
  };
  return { cdp, nav, tabs, ext, version, close, exe };
}

// ---- input helpers (touch, like a phone) ----
export async function tapAt(b, s, x, y) {
  const fire = (type, touchPoints) => Promise.race([b.cdp.send('Input.dispatchTouchEvent', { type, touchPoints }, s).catch(() => {}), sleep(3000)]);
  await fire('touchStart', [{ x, y }]);
  await fire('touchEnd', []);
}
// Tap the element with data-act=<act>, wherever it is (closed shadow roots included).
export async function tapAction(b, s, act) {
  const { root } = await b.cdp.send('DOM.getDocument', { depth: -1, pierce: true }, s);
  let found = null;
  const walk = (n) => {
    if (found || !n) return;
    const a = n.attributes || [];
    for (let i = 0; i < a.length; i += 2) if (a[i] === 'data-act' && a[i + 1] === act) { found = n; return; }
    for (const c of [...(n.children || []), ...(n.shadowRoots || []), ...(n.contentDocument ? [n.contentDocument] : [])]) walk(c);
  };
  walk(root);
  if (!found) return false;
  const { model } = await b.cdp.send('DOM.getBoxModel', { backendNodeId: found.backendNodeId }, s).catch(() => ({}));
  if (!model) return false;
  const q = model.content;
  await tapAt(b, s, (q[0] + q[4]) / 2, (q[1] + q[5]) / 2);
  return true;
}

/**
 * Records main-frame and sub-frame navigations per tab, in order.
 * Each record: { tabId, frameId, isMain, url, redirect, gesture, renderer, reason, time }
 */
export class NavRecorder {
  constructor() { this.records = []; this.requested = []; this.dialogs = []; }
  clear() { this.records.length = 0; this.requested.length = 0; this.dialogs.length = 0; }
  onEvent(method, p, targetId, tabs) {
    const noHash = (u) => String(u).split('#')[0];
    if (method === 'Page.frameRequestedNavigation') {
      // Only renderer-initiated navigations produce this event.
      this.requested.push({ url: noHash(p.url), reason: p.reason, time: Date.now(), used: false });
      return;
    }
    if (method === 'Page.windowOpen') {
      // window.open / target=_blank: the new tab's first navigation is started by the page
      this.requested.push({ url: noHash(p.url), reason: 'windowOpen', gesture: p.userGesture, time: Date.now(), used: false });
      return;
    }
    if (method === 'Page.javascriptDialogOpening') { this.dialogs.push(p); return; }
    if (method !== 'Network.requestWillBeSent' || p.type !== 'Document') return;
    const url = p.request.url;
    const redirect = !!p.redirectResponse;
    let renderer = false, reason = 'browser', gesture = !!p.hasUserGesture;
    if (!redirect) {
      // match a pending renderer-initiated request for this URL
      const r = this.requested.find((q) => !q.used && q.url === noHash(url) && Date.now() - q.time < 5000);
      if (r) { r.used = true; renderer = true; reason = r.reason; gesture = gesture || !!r.gesture; }
    }
    const tab = tabs.get(targetId);
    this.records.push({
      tabId: targetId, frameId: p.frameId, isMain: !!tab && p.frameId === targetId,
      url, redirect, gesture, renderer, reason,
      method: p.request.method, opener: tab?.openerId || null, time: Date.now(),
    });
  }
}
