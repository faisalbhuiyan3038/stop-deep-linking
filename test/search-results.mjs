// Real search engine (DuckDuckGo) as an Android phone: tap the first result for each query and
// check whether the result was loaded by the browser (safe from App Links) or by the page.
//   node test/google-results.mjs [--baseline]
import { launch } from './run.mjs';

const BASELINE = process.argv.includes('--baseline');
const QUERIES = [
  ['youtube me at the zoo', /youtube\.com/],
  ['reddit r/android', /reddit\.com/],
  ['instagram nasa', /instagram\.com/],
  ['amazon kindle paperwhite', /amazon\.[a-z.]+/],
  ['spotify daft punk', /spotify\.com/],
  ['wikipedia eiffel tower', /wikipedia\.org/],
];

// Each engine: search URL, CSS for result links, and its own hostname pattern.
const ENGINES = [
  // Google and Bing serve CAPTCHAs / no results to automated browsers; their link formats are covered by run.mjs
  ['duckduckgo', (q) => `https://html.duckduckgo.com/html/?q=${q}`, 'a.result__a[href]', /duckduckgo\.com/],
];
const b = await launch('chromium', { withExtension: !BASELINE });
console.log(`Search results, ${b.ctx.browser()?.version() ?? ''} ${BASELINE ? '(baseline, NO extension)' : '(with extension)'}`);
let bad = 0;
for (const [engine, searchUrl, sel, own] of ENGINES) for (const [q, want] of QUERIES) {
  const label = `${engine}: ${q}`;
  const page = await b.ctx.newPage();
  await page.goto(searchUrl(encodeURIComponent(q)), { waitUntil: 'domcontentloaded' }).catch(() => {});
  await page.waitForTimeout(1500);
  if (/sorry|consent|captcha/i.test(page.url())) { console.log(`  ${label.padEnd(40)} skipped: bot check (${new URL(page.url()).pathname})`); await page.close(); continue; }
  const link = page.locator(sel);
  const texts = await link.evaluateAll((as) => as.map((a) => a.href + ' ' + a.textContent));
  let i = texts.findIndex((t) => want.test(t));
  if (i < 0) i = texts.findIndex((t) => !own.test(t.split(' ')[0]));
  if (i < 0) { console.log(`  ${label.padEnd(40)} no result link found`); await page.close(); continue; }
  const opened = [];
  const onPage = (p) => opened.push(p);
  b.ctx.on('page', onPage);
  await link.nth(i).tap({ timeout: 5000 }).catch(() => link.nth(i).click());
  await page.waitForTimeout(3000);
  b.ctx.off('page', onPage);
  const landed = [page, ...opened].find((p) => !own.test(new URL(p.url()).hostname) && /^https?:/.test(p.url()));
  const referrer = landed ? await landed.evaluate(() => document.referrer).catch(() => '?') : null;
  const by = !landed ? 'did not leave the results page' : referrer === '' ? 'browser (safe)' : `PAGE (referrer ${referrer || '?'})`;
  if (!BASELINE && landed && referrer !== '') bad++;
  if (!landed) bad++;
  console.log(`  ${q.padEnd(28)} -> ${(landed ? new URL(landed.url()).hostname : '-').padEnd(22)} loaded by ${by}`);
  for (const p of opened) await p.close().catch(() => {});
  await page.close();
}
await b.close();
process.exit(bad ? 1 : 0);
