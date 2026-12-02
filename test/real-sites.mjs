// Real sites, checked with the Android oracle (test/lib/android-model.mjs).
// You arrive on each page by tapping a link (like from search results), then the test taps
// the page's "open in app" style button. Apps assumed installed (the oracle's phone, not the
// extension, which finds app sites from their assetlinks.json): the sites below and any
// custom scheme.
//   node test/real-sites.mjs [--baseline] [--only=vipshort] [--headed] [-v]
import http from 'node:http';
import { launch, sleep, tapAction } from './lib/cdp.mjs';
import { simulate, makeApps, describe as desc } from './lib/android-model.mjs';

const argv = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--?/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const BASELINE = !!argv.baseline;
const isApp = makeApps(['play.google.com', 'youtube.com', 'youtu.be', 'reddit.com', 'maps.app.goo.gl', 'aliexpress.com',
  'pinterest.com', 'pin.it', 'instagram.com', 'facebook.com', 'x.com', 'twitter.com', 'tiktok.com', 'amazon.com', 'wa.me']);

// [name, url, text of the thing to tap on the page (regex) or null]
const SITES = [
  ['vipshort: open in app', 'https://link.vipshort.in/1SSZ7E', /open in via browser/i],
  ['vipshort: continue', 'https://link.vipshort.in/1SSZ7E', /continue in browser/i],
  ['play store link', 'https://play.google.com/store/apps/details?id=org.mozilla.firefox', null],
  ['youtube watch', 'https://m.youtube.com/watch?v=jNQXAC9IVRw', /open app|open in app|open in the youtube app/i],
  ['reddit', 'https://www.reddit.com/r/Android/', /open app|open in app|use app/i],
  ['google maps', 'https://maps.app.goo.gl/', /open app|open in app/i],
  ['aliexpress', 'https://www.aliexpress.com/', /open app|open in app|get the app/i],
  ['pinterest pin', 'https://www.pinterest.com/pin/1196337398929993/', /open app|open in app|get the app/i],
  ['instagram', 'https://www.instagram.com/instagram/', /open app|open in app|use the app|get the app/i],
];

// local page with one link: "tapping a search result"
const srv = http.createServer((req, res) => {
  const to = new URL(req.url, 'http://x').searchParams.get('to') || '';
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end(`<!doctype html><meta name=viewport content="width=device-width"><a id=t href="${to.replace(/"/g, '&quot;')}" style="display:block;font-size:40px;padding:20px">result</a>`);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const from = (to) => `http://search.test:${srv.address().port}/?to=${encodeURIComponent(to)}`;

const b = await launch({ withExtension: !BASELINE, headless: !argv.headed });
if (b.ext) await b.ext.eval(`chrome.storage.local.set({ mode: 'ask', appChoices: {}, schemeChoices: {}, notInstalled: {}, allowSites: [] })`);
console.log(`\n## real sites, ${b.version} ${BASELINE ? '(baseline: NO extension)' : '(with extension)'}\n`);
const evalIn = async (s, expr) => (await b.cdp.send('Runtime.evaluate', { expression: expr, returnByValue: true }, s).catch(() => ({ result: {} }))).result?.value;
const tap = async (s, x, y) => {
  const fire = (type, touchPoints) => Promise.race([b.cdp.send('Input.dispatchTouchEvent', { type, touchPoints }, s).catch(() => {}), sleep(3000)]);
  await fire('touchStart', [{ x, y }]); await fire('touchEnd', []);
};
const mainTab = () => [...b.tabs.values()].find((t) => !t.openerId) || [...b.tabs.values()][0];

let silent = 0;
for (const [name, url, button] of SITES) {
  if (argv.only && !name.includes(argv.only) && !url.includes(argv.only)) continue;
  const m = mainTab();
  for (const t of [...b.tabs.values()]) if (t !== m) await b.cdp.send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
  await b.cdp.send('Page.navigate', { url: 'about:blank' }, m.sessionId).catch(() => {});
  await sleep(200);
  b.nav.clear();
  await b.cdp.send('Page.navigate', { url: from(url) }, m.sessionId).catch(() => {});
  await sleep(600);
  await tap(m.sessionId, 100, 50);
  await sleep(4000);
  let tapped = '';
  // The extension asked before leaving the results page: answer "Stay in browser"
  if (b.ext && (await tapAction(b, m.sessionId, 'stay'))) { tapped += ' [stay in browser]'; }
  await sleep(4000);
  if (button) {
    const at = await evalIn(mainTab().sessionId, `(() => {
      const re = ${button};
      for (const el of document.querySelectorAll('a,button,[role=button]')) {
        const t = (el.innerText || '').trim().replace(/\\s+/g, ' ');
        const r = el.getBoundingClientRect();
        if (re.test(t) && r.width && r.height) { el.scrollIntoView({ block: 'center' }); const q = el.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2, t }; }
      }
      return null; })()`);
    if (at) { await tap(mainTab().sessionId, at.x, at.y); tapped += ` tapped "${at.t.slice(0, 30)}"`; await sleep(4000); }
    else tapped += ' (button not found)';
  }
  const sim = simulate(b.nav.records, isApp);
  const opened = sim.filter((r) => r.outcome === 'app');
  const asked = sim.filter((r) => r.outcome === 'browser-prompt');
  let prompt = null;
  for (const t of b.tabs.values()) {
    if (b.ext && t.url.startsWith(b.ext.origin + '/ask.html')) prompt = 'ask page';
    const k = await evalIn(t.sessionId, `(() => { const h = document.querySelector('stop-deep-linking'); return h && h.style.display !== 'none' ? h.dataset.kind : null; })()`);
    if (k) prompt = k + ' prompt';
  }
  if (!BASELINE && opened.length) silent++;
  const where = [...b.tabs.values()].map((t) => t.url.slice(0, 60)).join(' | ');
  console.log(`${(opened.length ? (BASELINE ? 'APP ' : 'LEAK') : 'ok  ')}  ${name.padEnd(22)}${tapped}`);
  if (opened.length) console.log(`        app opens without asking: ${desc(opened[0])} (${opened[0].why})`);
  if (asked.length) console.log(`        browser's own prompt: ${desc(asked[0])}`);
  if (prompt) console.log(`        extension: ${prompt}`);
  console.log(`        tab: ${where}`);
  if (argv.v) for (const r of sim) console.log('          ' + desc(r) + (r.outcome ? ` => ${r.outcome}` : ''));
}
await b.close();
srv.close();
console.log(BASELINE ? '' : `\n${silent ? silent + ' site(s) opened an app without asking' : 'No site opened an app without asking.'}`);
process.exit(!BASELINE && silent ? 1 : 0);
