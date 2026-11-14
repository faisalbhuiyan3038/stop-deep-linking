// Service worker.
//  * declarativeNetRequest rules for what page scripts never see:
//      - HTTP redirects to app schemes (302 Location: market://...)  -> ask.html
//      - page-initiated navigations to another site, including the hops of a server
//        redirect chain (tap -> 302 -> youtube.com)                  -> ask.html (it asks or bounces)
//      - <iframe src="app://"> written into HTML                     -> CSP frame-src
//  * "bounce": loads a URL so Android keeps it in the browser (see bounce()).
//  * badge counter, recent-attempt log, sub-frame -> top-frame prompt relay.
importScripts('common.js');

const LOG_MAX = 50;
// Location header globs that point at an app.
const KNOWN_APP_LOCATIONS = ['intent:*', 'market:*', 'itms-apps:*', 'itms-appss:*', 'itms-services:*', 'android-app:*'];
// Generic "otherscheme://..." with exclusions for web and relative URLs that merely contain "://".
const ANY_SCHEME = ['*://*'];
const NOT_APP = ['http://*', 'https://*', 'HTTP://*', 'HTTPS://*', 'Http://*', 'Https://*', '/*', '.*', '?*', '#*', '*=http*', '*=//*'];
const DYNAMIC_IDS = [1, 2, 3, 4, 5];
const BOUNCE_MS = 10000;

const settings = () => chrome.storage.local.get(SDL.DEFAULTS);
const askUrl = (kind) => chrome.runtime.getURL('ask.html') + '?k=' + kind + '#';

// ---------------- rules ----------------
async function syncRules() {
  const s = await settings();
  const rules = [];
  const allow = s.allowSites;
  const notFromAllowed = allow.length ? { excludedInitiatorDomains: allow, excludedRequestDomains: allow } : {};
  if (s.enabled && s.blockRedirects) {
    const cond = (types, values, excluded) => ({
      regexFilter: '^.*$', resourceTypes: types, ...notFromAllowed,
      responseHeaders: [{ header: 'location', values }],
      ...(excluded ? { excludedResponseHeaders: [{ header: 'location', values: excluded }] } : {}),
    });
    const toAsk = { type: 'redirect', redirect: { regexSubstitution: askUrl('hop') + '\\0' } };
    rules.push(
      { id: 1, priority: 2, condition: cond(['main_frame'], KNOWN_APP_LOCATIONS), action: toAsk },
      { id: 2, priority: 2, condition: cond(['main_frame'], ANY_SCHEME, NOT_APP), action: toAsk },
      { id: 3, priority: 2, condition: cond(['sub_frame'], KNOWN_APP_LOCATIONS), action: { type: 'block' } },
      { id: 5, priority: 2, condition: cond(['sub_frame'], ANY_SCHEME, NOT_APP), action: { type: 'block' } },
    );
  }
  if (s.enabled) {
    // <iframe src="app://"> in server HTML starts loading before any script runs. An extra
    // CSP only ever narrows a page's policy, so this blocks app-scheme frames only.
    rules.push({
      id: 4, priority: 1,
      condition: { resourceTypes: ['main_frame', 'sub_frame'], ...(allow.length ? { excludedRequestDomains: allow } : {}) },
      action: { type: 'modifyHeaders', responseHeaders: [{ header: 'content-security-policy', operation: 'append',
        value: 'frame-src http: https: data: blob: about: filesystem: chrome-extension: moz-extension:' }] },
    });
  }
  for (const r of rules) {
    // one by one: older Chromium (< 128) rejects responseHeaders conditions; keep the rest
    try { await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [r.id], addRules: [r] }); }
    catch (e) { console.warn(`rule ${r.id} unavailable:`, e.message); }
  }
  const keep = new Set(rules.map((r) => r.id));
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: DYNAMIC_IDS.filter((id) => !keep.has(id)) });
  await syncNetRule(s);
}

// Server redirects to *web* URLs. On Android the app is chosen when the browser receives
// the 302 (before any request to the new URL is made, so a rule on that new request would
// be too late). These rules act on the 302 response itself and send it to ask.html,
// which asks (app sites) or re-loads the target from the browser side:
//   NET_KNOWN  302 Location: <a site in the app list>, any tab
//   NET_WATCH  302 Location: <any web URL>, only in tabs where you tapped in the last 15 s
//              (a redirect chain only opens apps if a tap started it)
// Tabs the extension is loading itself (bounce, "Open app") are excluded for a moment.
const NET_KNOWN = 6, NET_WATCH = 7;
const WATCH_MS = 15000;
const hostGlobs = (entry) => {
  const i = entry.indexOf('/');
  const d = i < 0 ? entry : entry.slice(0, i);
  const p = i < 0 ? '' : entry.slice(i);
  return p
    ? [`http*://${d}${p}*`, `http*://*.${d}${p}*`, `http*://${d}:*${p}*`, `http*://*.${d}:*${p}*`]
    : [`http*://${d}`, `http*://${d}/*`, `http*://${d}:*`, `http*://*.${d}`, `http*://*.${d}/*`, `http*://*.${d}:*`];
};
let netRuleQueue = Promise.resolve();
function syncNetRule(s) {
  netRuleQueue = netRuleQueue.then(async () => {
    s = s || await settings();
    const { passTabs = {}, watchTabs = {} } = await chrome.storage.session.get(['passTabs', 'watchTabs']);
    const now = Date.now();
    const pass = Object.keys(passTabs).filter((t) => passTabs[t] > now).map(Number);
    const watch = Object.keys(watchTabs).filter((t) => watchTabs[t] > now).map(Number).filter((t) => !pass.includes(t));
    const addRules = [];
    if (s.enabled && s.appLinks) {
      const entries = SDL.appDomains(s).map((e) => String(e).trim().toLowerCase()).filter(Boolean)
        .filter((e) => s.appChoices[e] !== 'app');
      const toAsk = { type: 'redirect', redirect: { regexSubstitution: askUrl('hop') + '\\0' } };
      const allowed = s.allowSites.length ? { excludedInitiatorDomains: s.allowSites, excludedRequestDomains: [...s.allowSites] } : {};
      // A redirect inside an app's own site (youtube.com -> m.youtube.com) is not a new app.
      const ownDomains = entries.filter((e) => !e.includes('/'));
      if (entries.length) {
        addRules.push({
          id: NET_KNOWN, priority: 1, action: toAsk,
          condition: {
            regexFilter: '^.*$', resourceTypes: ['main_frame'], ...allowed,
            excludedRequestDomains: [...(allowed.excludedRequestDomains || []), ...ownDomains],
            responseHeaders: [{ header: 'location', values: entries.flatMap(hostGlobs) }],
            ...(pass.length ? { excludedTabIds: pass } : {}),
          },
        });
      }
      if (watch.length) {
        addRules.push({
          id: NET_WATCH, priority: 1, action: toAsk,
          condition: {
            regexFilter: '^.*$', resourceTypes: ['main_frame'], tabIds: watch, ...allowed,
            responseHeaders: [{ header: 'location', values: ['http://*', 'https://*', 'HTTP://*', 'HTTPS://*', 'Http://*', 'Https://*'] }],
          },
        });
      }
    }
    for (const id of [NET_KNOWN, NET_WATCH]) {
      const r = addRules.find((x) => x.id === id);
      try { await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [id], addRules: r ? [r] : [] }); }
      catch (e) { console.warn(`redirect rule ${id} unavailable:`, e.message); }
    }
  }).catch((e) => console.warn(e));
  return netRuleQueue;
}

async function setTabTimer(key, tabId, ms) {
  const st = await chrome.storage.session.get(key);
  const m = st[key] || {};
  if (ms > 0) m[tabId] = Date.now() + ms; else delete m[tabId];
  await chrome.storage.session.set({ [key]: m });
  await syncNetRule();
  if (ms > 0) setTimeout(() => expireTab(key, tabId), ms + 50);
}
async function expireTab(key, tabId) {
  const st = await chrome.storage.session.get(key);
  if (st[key] && st[key][tabId] && st[key][tabId] <= Date.now()) await setTabTimer(key, tabId, 0);
}
// The extension itself is loading this tab's next page: no rules for a moment.
const passTab = (tabId, ms = BOUNCE_MS) => setTabTimer('passTabs', tabId, ms);
const unpassTab = (tabId) => setTabTimer('passTabs', tabId, 0);
// You tapped in this tab: redirects in the next 15 s could open an app.
async function watchTab(tabId) {
  const { watchTabs = {} } = await chrome.storage.session.get('watchTabs');
  if (watchTabs[tabId] && watchTabs[tabId] - Date.now() > WATCH_MS - 1500) return; // just did
  await setTabTimer('watchTabs', tabId, WATCH_MS);
}

chrome.runtime.onInstalled.addListener(async () => {
  const cur = await chrome.storage.local.get(null);
  const missing = {};
  for (const k in SDL.DEFAULTS) if (!(k in cur)) missing[k] = SDL.DEFAULTS[k];
  if ('routeVia' in cur) await chrome.storage.local.remove('routeVia'); // old setting
  if (Object.keys(missing).length) await chrome.storage.local.set(missing);
  await syncRules();
});
chrome.runtime.onStartup.addListener(syncRules);
chrome.storage.onChanged.addListener((ch, area) => {
  if (area === 'local' && (ch.enabled || ch.blockRedirects || ch.allowSites || ch.appLinks || ch.appChoices || ch.appDomains)) syncRules();
});

// ---------------- bounce ----------------
// Android opens an app for an https link only when the *navigation chain* was started by a
// tap in the page (Chromium ExternalNavigationHandler / RedirectHandler); script redirects
// and server redirects inherit that chain for 15 s. A chain started by the browser never
// opens an app. So: load the extension's go.html from the browser side, and let it replace
// itself with the URL. Every hop after that, redirects included, belongs to that safe chain.
async function bounce(tabId, url, { newTab = false, asked = false, openerTab } = {}) {
  if (!/^https?:\/\//i.test(url)) return { ok: false };
  const go = chrome.runtime.getURL('go.html') + '#' + encodeURIComponent(url);
  let id = tabId;
  if (newTab) {
    const t = await chrome.tabs.create({ url: 'about:blank', openerTabId: openerTab?.id, index: openerTab ? openerTab.index + 1 : undefined, active: true });
    id = t.id;
  }
  await passTab(id);
  const { bounced = {} } = await chrome.storage.session.get('bounced');
  bounced[id] = { url, host: hostOf(url), asked, time: Date.now() };
  await chrome.storage.session.set({ bounced });
  await chrome.tabs.update(id, { url: go });
  return { ok: true };
}
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };

// The page reached after a bounce (and any redirects): was it an app site nobody asked about?
async function landed(tabId, url) {
  const { bounced = {} } = await chrome.storage.session.get('bounced');
  const b = bounced[tabId];
  if (!b) return { landing: false };
  delete bounced[tabId];
  await chrome.storage.session.set({ bounced });
  const s = await settings();
  if (!s.enabled || !s.appLinks || s.mode !== 'ask' || Date.now() - b.time > 30000) return { landing: false };
  const entry = SDL.appEntryFor(url, SDL.appDomains(s));
  if (!entry || s.appChoices[entry] === 'browser') return { landing: false };
  if (b.asked && SDL.appEntryFor(b.url, SDL.appDomains(s)) === entry) return { landing: false };
  return { landing: true, entry };
}

// ---------------- where a caught redirect pointed ----------------
// The rules above can only pass the redirecting URL to ask.html; the Location header
// (the app link or app site) is read here so ask.html can offer "Open app".
const lastRedirect = new Map(); // tabId -> { src, target, time }
chrome.webRequest.onHeadersReceived.addListener((d) => {
  if (d.statusCode < 300 || d.statusCode > 399 || d.tabId < 0) return;
  const loc = (d.responseHeaders || []).find((h) => h.name.toLowerCase() === 'location');
  if (!loc || !loc.value) return;
  let target;
  try { target = new URL(loc.value, d.url).href; } catch { target = loc.value; }
  const r = { src: d.url, target, time: Date.now() };
  lastRedirect.set(d.tabId, r);
  chrome.storage.session.get('redirects').then(({ redirects = {} }) => {
    redirects[d.tabId] = r;
    chrome.storage.session.set({ redirects });
  });
}, { urls: ['<all_urls>'], types: ['main_frame'] }, ['responseHeaders']);

async function redirectInfo(tabId, src) {
  for (let i = 0; i < 20; i++) {
    let r = lastRedirect.get(tabId);
    if (!r) r = ((await chrome.storage.session.get('redirects')).redirects || {})[tabId];
    if (r && (!src || r.src === src)) return r;
    await new Promise((res) => setTimeout(res, 50));
  }
  return null;
}

// ---------------- log / badge ----------------
async function record(info, tabId) {
  const { log = [], counts = {} } = await chrome.storage.session.get(['log', 'counts']);
  log.unshift({ ...info, time: Date.now(), tabId });
  log.length = Math.min(log.length, LOG_MAX);
  if (tabId >= 0) counts[tabId] = (counts[tabId] || 0) + 1;
  await chrome.storage.session.set({ log, counts });
  if (tabId >= 0) {
    chrome.action.setBadgeBackgroundColor({ tabId, color: '#c5283d' }).catch(() => {});
    chrome.action.setBadgeText({ tabId, text: String(counts[tabId]) }).catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg.type !== 'string') return;
  const tab = sender.tab || (msg.tabId != null ? { id: msg.tabId, index: 0 } : null);
  const reply = (p) => { p.then(sendResponse, (e) => sendResponse({ ok: false, error: String(e && e.message) })); return true; };
  switch (msg.type) {
    case 'bounce':
      if (!tab) return;
      return reply(bounce(tab.id, msg.url, { newTab: !!msg.newTab, asked: !!msg.asked, openerTab: sender.tab }));
    case 'pass': // the user chose "Open app": let the tab's own navigation through
      if (!tab) return;
      return reply(passTab(tab.id, 5000).then(() => ({ ok: true })));
    case 'watch': // a tap in the page
      if (!tab) return;
      return reply(watchTab(tab.id).then(() => ({ ok: true })));
    case 'landed':
      if (!tab) return;
      return reply(landed(tab.id, msg.url));
    case 'redirect-info':
      return reply(redirectInfo(msg.tabId, msg.src));
    case 'blocked':
      if (!sender.tab) return;
      record(msg.info, sender.tab.id);
      if (sender.frameId !== 0) chrome.tabs.sendMessage(sender.tab.id, { type: 'show-prompt', info: msg.info }, { frameId: 0 }).catch(() => {});
      return;
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, change, tab) => {
  // a bounced page has loaded (its server redirects are over): rules apply again
  if (change.status === 'complete' && /^https?:/.test(tab.url || '')) {
    const { passTabs = {} } = await chrome.storage.session.get('passTabs');
    if (passTabs[tabId]) unpassTab(tabId);
  }
  if (change.status !== 'loading') return;
  const { counts = {} } = await chrome.storage.session.get('counts');
  if (counts[tabId]) {
    delete counts[tabId];
    await chrome.storage.session.set({ counts });
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
  }
});
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const st = await chrome.storage.session.get(['counts', 'bounced', 'redirects']);
  for (const k of ['counts', 'bounced', 'redirects']) if (st[k] && st[k][tabId]) { delete st[k][tabId]; await chrome.storage.session.set({ [k]: st[k] }); }
  unpassTab(tabId);
});
