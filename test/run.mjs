// Real-browser tests with an Android oracle.
//
// Desktop Chromium can't open Android apps, so each case records the navigations the
// browser really makes (CDP) and replays them through test/lib/android-model.mjs, a model
// of Chrome-on-Android's ExternalNavigationHandler. That tells us whether a phone would
// have opened an app without asking.
//
// Every case starts the way you browse: you are on a page and TAP a link to the case page
// (a fresh, tap-started navigation chain). That matters: Android lets any redirect in the
// 15 s after a tap open an app, which the old tests never exercised.
//
//   node test/run.mjs                 with the extension (must never open an app unasked)
//   node test/run.mjs --baseline      without it (shows each case really opens an app)
//   node test/run.mjs --only=applink  run matching cases;  --browser=edge|vivaldi|<exe>;  --headed;  -v
import { launch, sleep, tapAt as tapAtB, tapAction as tapActionB } from './lib/cdp.mjs';
import { simulate, makeApps, describe as desc } from './lib/android-model.mjs';
import { start, u, APP_HOSTS } from './server.mjs';
import { inSync } from '../tools/sync-common.mjs';

if (!inSync()) { console.error('extension/src/common.main.js is out of date: run npm run sync'); process.exit(1); }

const argv = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--?/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const BASELINE = !!argv.baseline;
const VERBOSE = !!argv.v;
const isApp = makeApps(APP_HOSTS);

// Extension settings used by the tests (anything unspecified = extension defaults)
const TEST_SETTINGS = { enabled: true, mode: 'ask', allowSites: [], appChoices: {}, schemeChoices: {}, notInstalled: {}, appHostsManual: [], neverAsk: [] };

/*
 * Case fields
 *   path      page on site.test reached by tapping a link (default /case/<id>)
 *   from      host of the page with that link (default site.test, i.e. same-site)
 *   tap       tap #t on the case page as well
 *   base      what Android does WITHOUT the extension: 'app' | 'browser-prompt' | 'none'
 *   prompt    what the extension must show: 'scheme' | 'app' | 'ask' | null
 *   tapFrame  tap the middle of iframe#f on the case page (a link inside a cross-origin frame)
 *   native    regex: the navigation to this URL must be the page's own (no extension hop)
 *   lands     regex: some tab must end on this URL (in the browser)
 *   allowed   the app opening is fine (e.g. mailto: you tapped)
 *   act       after the prompt, tap this button: 'open' | 'stay' | 'remember+open' | 'back'
 *   then      after act: { app: true } (app must open now) | { lands } | { noPrompt: true } (not asked again)
 *   fallback  after "open", play Android loading the intent's browser_fallback_url (app not installed)
 *   settings  extension settings for this case
 *   ctx       the landed page's request context (/ctx-check title JSON) must match: { key: regex }
 */
const srv = await start(); // before CASES: u() needs the port
const CASES = [
  // custom schemes fired by the page right after you arrive
  ['location-href', { base: 'app', prompt: 'scheme' }],
  ['location-replace', { base: 'app', prompt: 'scheme' }],
  ['location-assign', { base: 'app', prompt: 'scheme' }],
  ['window-location', { base: 'app', prompt: 'scheme' }],
  ['top-location', { base: 'app', prompt: 'scheme' }],
  ['meta-refresh', { base: 'app', prompt: 'scheme' }],
  ['form-submit', { base: 'app', prompt: 'scheme' }],
  ['synthetic-click', { base: 'app', prompt: 'scheme' }],
  ['delayed-redirect', { base: 'app', prompt: 'scheme', wait: 2500 }],
  ['mailto-auto', { base: 'app', prompt: 'scheme' }],
  ['iframe-src', { base: 'none', prompt: 'scheme' }],
  ['iframe-static', { base: 'none', prompt: 'scheme' }],
  ['xorigin-iframe', { path: '/xframe', base: 'none', prompt: 'scheme' }],
  ['http-redirect', { path: '/r302?to=' + encodeURIComponent('market://details?id=redirected'), base: 'app', prompt: 'ask' }],
  ['http-redirect-chain', { path: '/r302?to=' + encodeURIComponent('/r302?to=' + encodeURIComponent('intent://x#Intent;scheme=foo;end')), base: 'app', prompt: 'ask' }],
  // custom schemes on tap
  ['click-intent', { tap: true, base: 'app', prompt: 'scheme' }],
  ['click-blank', { tap: true, base: 'app', prompt: 'scheme' }],
  ['click-js', { tap: true, base: 'app', prompt: 'scheme' }],
  ['click-span-in-a', { tap: true, base: 'app', prompt: 'scheme' }],
  ['click-iframe', { tap: true, base: 'app', prompt: 'scheme' }],
  ['click-window-open', { tap: true, base: 'app', prompt: 'scheme' }],
  ['click-form-blank', { tap: true, base: 'app', prompt: 'scheme' }],
  ['mailto-tap', { tap: true, base: 'app', prompt: null, allowed: true }],
  // https App Links
  ['applink-tap', { tap: true, base: 'app', prompt: 'app' }],
  ['applink-tap-unknown', { tap: true, base: 'app', prompt: 'app' }],
  ['applink-blank', { tap: true, base: 'app', prompt: 'app' }],
  ['applink-js-tap', { tap: true, base: 'app', prompt: 'app' }],
  ['applink-auto', { base: 'app', prompt: 'app' }],
  ['applink-auto-unknown', { base: 'app', prompt: 'app' }],
  ['applink-302-same', { tap: true, base: 'app', prompt: 'ask' }],
  ['applink-302-same-unknown', { tap: true, base: 'app', prompt: 'ask' }],
  ['applink-shortener', { tap: true, base: 'app', prompt: 'ask' }],
  ['applink-short-js', { tap: true, base: 'app', prompt: 'app', wait: 2000 }],
  ['applink-3hop', { tap: true, base: 'app', prompt: 'ask', wait: 2500 }],
  ['applink-window-open', { tap: true, base: 'app', prompt: 'app' }],
  ['applink-wild', { tap: true, base: 'app', prompt: 'app' }],
  ['applink-slow', { tap: true, base: 'none', prompt: null, lands: /slow\.test(:\d+)?\/item\/slow/, wait: 3000 }],
  ['applink-post', { tap: true, base: 'none', prompt: null, lands: /app\.test(:\d+)?\/post/ }],
  ['google-tracker-unknown', { from: 'www.google.test', path: null, google: u('other-app.test', '/item/google'), base: 'app', prompt: 'ask' }],
  // hidden tricks
  // (window.open uses up the tap, so the popup's own navigation can't open an app unasked)
  ['popup-drive', { tap: true, base: 'browser-prompt', prompt: null }],
  ['popup-drive-applink', { tap: true, base: 'none', prompt: null }],
  // blocked by the frame-src CSP (Chrome doesn't tell which app it was, so no prompt)
  ['iframe-drive', { tap: true, base: 'app', prompt: null }],
  ['xframe-top-link', { tapFrame: true, base: 'app', prompt: 'app' }],
  ['xframe-top-intent', { tapFrame: true, base: 'app', prompt: 'scheme' }],
  ['google-result', { from: 'www.google.test', path: null, google: u('app.test', '/watch?v=google'), base: 'app', prompt: 'ask' }],
  ['entry-crosssite', { from: 'web.test', path: null, direct: u('app.test', '/watch?v=entry'), base: 'app', prompt: 'app' }],
  ['interstitial', { tap: true, base: 'app', prompt: 'scheme' }],
  // ordinary navigation must keep working, with no prompt
  ['normal-link', { tap: true, base: 'none', prompt: null, lands: /site\.test.*\/ok\?v=link/ }],
  ['normal-redirect', { base: 'none', prompt: null, lands: /site\.test.*\/ok\?v=script/ }],
  ['normal-302', { tap: true, base: 'none', prompt: null, lands: /site\.test.*\/ok\?v=302/ }],
  ['crosssite-web', { tap: true, base: 'none', prompt: null, lands: /web\.test.*\/ok\?v=cross/, native: /web\.test.*\/ok\?v=cross/ }],
  ['hash-link', { tap: true, base: 'none', prompt: null, lands: /#section$/ }],
  ['hop-ctx-web', { tap: true, base: 'none', prompt: null, lands: /web\.test.*\/ctx-check/, wait: 2500,
    ctx: { cookie: /hopc=1/, referer: /site\.test.*\/case\/hop-ctx-web/, hash: /^#frag$/ } }],
  ['spa-intercept', { tap: true, base: 'none', prompt: null, lands: /\/spa\/next$/, title: 'spa-ok' }],
  ['same-host-app', { from: 'app.test', path: null, direct: u('app.test', '/watch?v=samehost'), base: 'none', prompt: null, lands: /app\.test.*samehost/ }],
  // answering the prompt
  ['scheme-open', { path: '/case/location-href', base: 'app', prompt: 'scheme', act: 'open', then: { app: true } }],
  ['scheme-stay', { path: '/case/location-href', base: 'app', prompt: 'scheme', act: 'stay', then: { lands: /web\.test.*\/fallback/ } }],
  ['interstitial-stay', { path: '/case/interstitial', tap: true, base: 'app', prompt: 'scheme', act: 'stay', then: { lands: /app\.test(:\d+)?\/store\/apps/ } }],
  ['applink-open', { path: '/case/applink-tap', tap: true, base: 'app', prompt: 'app', act: 'open', then: { app: true } }],
  ['applink-stay', { path: '/case/applink-tap', tap: true, base: 'app', prompt: 'app', act: 'stay', then: { lands: /app\.test(:\d+)?\/watch\?v=tap/ } }],
  ['applink-remember', { path: '/case/applink-tap', tap: true, base: 'app', prompt: 'app', act: 'remember+open', then: { app: true }, again: { app: true } }],
  ['ask-open', { path: '/r302?to=' + encodeURIComponent('market://details?id=redirected'), base: 'app', prompt: 'ask', act: 'open', then: { app: true } }],
  ['ask-app-open', { path: '/case/applink-302-same', tap: true, base: 'app', prompt: 'ask', act: 'open', then: { app: true } }],
  ['hop-ctx-app', { path: '/case/hop-ctx-app', tap: true, base: 'app', prompt: 'ask', act: 'stay', then: { lands: /app\.test.*\/ctx-check/ },
    ctx: { referer: /site\.test.*\/case\/hop-ctx-app/, hash: /^#frag$/ } }],
  ['ask-app-stay', { path: '/case/applink-302-same', tap: true, base: 'app', prompt: 'ask', act: 'stay', then: { lands: /app\.test(:\d+)?\/watch\?v=302/ } }],
  ['shortener-open', { path: '/case/applink-shortener', tap: true, base: 'app', prompt: 'ask', act: 'open', then: { app: true } }],
  ['frame-top-open', { path: '/case/xframe-top-link', tapFrame: true, base: 'app', prompt: 'app', act: 'open', then: { app: true } }],
  ['scheme-remember', { path: '/case/location-href', base: 'app', prompt: 'scheme', act: 'remember+open', then: { app: true }, again: { app: true } }],
  ['spam-stay', { path: '/case/intent-spam', base: 'app', prompt: 'scheme', act: 'stay', then: { noPrompt: true } }],
  ['not-installed', { path: '/case/applink-uninstalled', tap: true, base: 'none', prompt: 'app', act: 'open', fallback: u('uninstalled.test', '/item/u'), then: {}, again: { lands: /uninstalled\.test(:\d+)?\/item\/u/ } }],
  // settings
  ['allow-listed-site', { path: '/case/location-href', base: 'app', prompt: null, allowed: true, settings: { allowSites: ['site.test'] } }],
  ['protection-off', { path: '/case/applink-auto', base: 'app', prompt: null, allowed: true, settings: { enabled: false } }],
  ['block-mode', { path: '/case/applink-tap', tap: true, base: 'app', prompt: null, lands: /app\.test(:\d+)?\/watch\?v=tap/, settings: { mode: 'silent' } }],
];

const b = await launch({ browser: argv.browser || 'chromium', withExtension: !BASELINE, headless: !argv.headed });
console.log(`\n## ${b.version} ${BASELINE ? '(baseline: NO extension)' : '(with extension)'}\n`);

const evalIn = async (s, expr) => (await b.cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, s).catch(() => ({ result: {} }))).result?.value;
const mainTab = () => [...b.tabs.values()].find((t) => !t.openerId) || [...b.tabs.values()][0];

const tapAt = (s, x, y) => tapAtB(b, s, x, y);
const tapAction = (s, act) => tapActionB(b, s, act);
async function tapSelector(s, sel) {
  for (let i = 0; i < 30; i++) {
    const r = await evalIn(s, `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    if (r) { await tapAt(s, r.x, r.y); return true; }
    await sleep(100);
  }
  return false;
}
// Which prompt is visible? Looks at every tab.
async function promptState() {
  for (const t of b.tabs.values()) {
    if (b.ext && t.url.startsWith(b.ext.origin + '/ask.html')) return { kind: 'ask', tab: t };
    const k = await evalIn(t.sessionId, `(() => { const h = document.querySelector('stop-deep-linking'); return h && h.style.display !== 'none' && h.getBoundingClientRect().height > 0 ? (h.dataset.kind || 'scheme') : null; })()`);
    if (k) return { kind: k, tab: t };
  }
  return { kind: null };
}
async function resetTabs() {
  const m = mainTab();
  for (const t of [...b.tabs.values()]) if (t !== m) await b.cdp.send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
  await b.cdp.send('Page.navigate', { url: 'about:blank' }, m.sessionId).catch(() => {});
  await sleep(150);
  return m;
}
async function setSettings(extra = {}) {
  if (!b.ext) return;
  await b.ext.eval(`chrome.storage.local.set(${JSON.stringify({ ...TEST_SETTINGS, ...extra })})`);
  await sleep(150);
}

// /ctx-check reports what its request carried; compare with the case's expectations.
async function checkCtx(c, notes, fail) {
  const t = [...b.tabs.values()].find((x) => /\/ctx-check/.test(x.url));
  let got = null;
  try { got = JSON.parse(await evalIn(t.sessionId, 'document.title')); } catch {}
  if (!got) return fail('no /ctx-check page');
  const bad = Object.keys(c.ctx).filter((k) => !c.ctx[k].test(got[k] || ''));
  if (bad.length) fail('lost on the way: ' + bad.map((k) => `${k}=${JSON.stringify(got[k])}`).join(' '));
  else notes.push('context kept: ' + JSON.stringify(got));
}

async function runCase(id, c) {
  await setSettings(c.settings);
  const tab = await resetTabs();
  b.nav.clear();
  const from = c.from || 'site.test';
  const target = c.direct || (c.path === null ? null : u('site.test', c.path || '/case/' + id));
  const entry = c.google ? u(from, '/search?to=' + encodeURIComponent(c.google)) : u(from, '/from?to=' + encodeURIComponent(target));
  await b.cdp.send('Page.navigate', { url: entry }, tab.sessionId).catch(() => {});
  await sleep(500);
  await tapSelector(tab.sessionId, '#t'); // tap the link that brings you to the case
  await sleep(900);
  if (c.tap) { await tapSelector(mainTab().sessionId, '#t'); }
  if (c.tapFrame) { await sleep(400); await tapSelector(mainTab().sessionId, '#f'); }
  await sleep(c.wait || 1300);

  const notes = [];
  let ok = true;
  const fail = (m) => { ok = false; notes.push('✗ ' + m); };
  const before = simulate(b.nav.records, isApp);
  const launched = before.filter((r) => r.outcome === 'app');
  const asked = before.filter((r) => r.outcome === 'browser-prompt');

  if (BASELINE) {
    const got = launched.length ? 'app' : asked.length ? 'browser-prompt' : 'none';
    if (got !== c.base) fail(`expected ${c.base} without the extension, got ${got}`);
    notes.push(launched.length ? 'app opens: ' + desc(launched[0]) + ` (${launched[0].why})` : asked.length ? 'browser asks: ' + desc(asked[0]) : 'nothing opens');
    if (c.ctx) { await sleep(300); await checkCtx(c, notes, fail); }
    if (VERBOSE) for (const r of before) notes.push('   ' + desc(r) + (r.outcome ? ` => ${r.outcome}` : ''));
    return { id, ok, notes };
  }

  // with the extension
  if (!c.allowed) {
    if (launched.length) fail('APP OPENED WITHOUT ASKING: ' + desc(launched[0]) + ` (${launched[0].why})`);
    if (asked.length) notes.push('(browser would show its own prompt: ' + desc(asked[0]) + ')');
  } else if (!launched.length && !asked.length) fail('app was expected to open (allowed) but did not');
  const p = await promptState();
  if ((p.kind || null) !== (c.prompt || null)) fail(`prompt: expected ${c.prompt || 'none'}, got ${p.kind || 'none'}`);
  else if (p.kind) notes.push(`${p.kind} prompt shown`);
  const urls = () => [...b.tabs.values()].map((t) => t.url);
  if (c.lands) {
    await sleep(300);
    if (!urls().some((x) => c.lands.test(x))) fail(`expected to land on ${c.lands}, tabs: ${urls().join(' | ')}`);
    else notes.push('landed in browser');
  }
  if (c.native) {
    const r = b.nav.records.find((x) => x.isMain && c.native.test(x.url));
    if (!r) fail(`no navigation to ${c.native}`);
    else if (!r.renderer || r.redirect) fail(`navigation to ${c.native} was not the page's own (${desc(r)})`);
    else if (b.nav.records.some((x) => x.url.startsWith('chrome-extension:'))) fail('went through an extension page');
    else notes.push('page navigated natively');
  }
  if (c.title) {
    const t = await evalIn(mainTab().sessionId, 'document.title');
    if (t !== c.title) fail(`title ${t}`);
  }

  if (c.act && p.kind) {
    const n = b.nav.records.length;
    const s = p.tab.sessionId;
    if (c.act === 'remember+open') { if (!(await tapAction(s, 'remember'))) fail('no remember toggle'); await sleep(100); }
    const act = c.act.replace('remember+', '');
    if (!(await tapAction(s, act))) fail(`no "${act}" button`);
    await sleep(1500);
    if (c.fallback) {
      // Android: no app for the intent, so it loads its browser_fallback_url into the tab
      if (!b.nav.records.slice(n).some((r) => r.url.startsWith('intent:'))) fail('"open" did not send an intent');
      await b.cdp.send('Page.navigate', { url: c.fallback }, p.tab.sessionId).catch(() => {});
      await sleep(800);
      notes.push('fallback loaded (app not installed)');
    }
    const after = simulate(b.nav.records, isApp).slice(n).filter((r) => !c.fallback || !r.url.startsWith('intent:'));
    const opened = after.filter((r) => r.outcome === 'app');
    if (c.then.app) { if (!opened.length) fail(`"${act}" did not open the app`); else notes.push(`"${act}" opened the app`); }
    else if (opened.length) fail(`"${act}" opened the app: ${desc(opened[0])}`);
    if (c.then.noPrompt) {
      await sleep(800);
      const p3 = await promptState();
      if (p3.kind) fail(`asked again after "${act}" (${p3.kind})`); else notes.push('not asked again');
    }
    if (c.then.lands) {
      if (!urls().some((x) => c.then.lands.test(x))) fail(`after "${act}" expected ${c.then.lands}, tabs: ${urls().join(' | ')}`);
      else notes.push(`"${act}" stayed in browser`);
    }
    if (c.again) {
      // same flow again: the remembered choice must apply without a prompt
      const t2 = await resetTabs();
      b.nav.clear();
      await b.cdp.send('Page.navigate', { url: entry }, t2.sessionId).catch(() => {});
      await sleep(500);
      await tapSelector(t2.sessionId, '#t'); await sleep(900);
      if (c.tap) await tapSelector(mainTab().sessionId, '#t');
      if (c.tapFrame) { await sleep(400); await tapSelector(mainTab().sessionId, '#f'); }
      await sleep(1300);
      const again = simulate(b.nav.records, isApp).filter((r) => r.outcome === 'app');
      const p2 = await promptState();
      if (p2.kind) fail(`asked again although remembered (${p2.kind})`);
      if (c.again.app && !again.length) fail('remembered "open in app" did not open the app');
      else if (!c.again.app && again.length) fail('opened the app the second time: ' + desc(again[0]));
      else notes.push('remembered');
      if (c.again.lands && !urls().some((x) => c.again.lands.test(x))) fail(`second time expected ${c.again.lands}, tabs: ${urls().join(' | ')}`);
    }
  } else if (c.act) fail('nothing to answer');
  if (c.ctx) await checkCtx(c, notes, fail);
  if (VERBOSE || !ok) for (const r of simulate(b.nav.records, isApp)) notes.push('   ' + desc(r) + (r.outcome ? ` => ${r.outcome}` : ''));
  return { id, ok, notes };
}

let failed = 0, total = 0;
for (const [id, c] of CASES) {
  if (argv.only && !String(argv.only).split(',').some((o) => id.includes(o))) continue;
  if (BASELINE && (c.act || c.settings)) continue;
  total++;
  let r;
  try { r = await runCase(id, c); } catch (e) { r = { id, ok: false, notes: ['✗ ' + e.message] }; }
  if (!r.ok) failed++;
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${id.padEnd(26)} ${r.notes[0] || ''}`);
  for (const n of r.notes.slice(1)) console.log(`      ${''.padEnd(26)} ${n}`);
}
console.log(`\n-- ${total - failed}/${total} passed`);
await b.close();
srv.close();
process.exit(failed ? 1 : 0);
