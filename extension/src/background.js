// Service worker.
//  * App Links: which sites have an app (applinks.js, from their assetlinks.json).
//  * declarativeNetRequest rules for what page scripts never see:
//      - HTTP redirects to app schemes (302 Location: market://...)       -> ask.html
//      - HTTP redirects to a site with an app, any tab                     -> ask.html
//      - HTTP redirects to a not-yet-checked site, right after a tap       -> ask.html (checks, then goes on)
//      - <iframe src="app://"> written into HTML                           -> CSP frame-src
//  * "bounce": loads a URL so Android keeps it in the browser ("Stay in browser").
//  * learns which apps aren't installed, badge counter, recent-attempt log, prompt relay.
importScripts('common.js', 'applinks.js');

const LOG_MAX = 50;
// Location header globs that point at an app.
const KNOWN_APP_LOCATIONS = ['intent:*', 'market:*', 'itms-apps:*', 'itms-appss:*', 'itms-services:*', 'android-app:*'];
// Generic "otherscheme://..." with exclusions for web and relative URLs that merely contain "://".
const ANY_SCHEME = ['*://*'];
const WEB_LOCATIONS = ['http://*', 'https://*', 'HTTP://*', 'HTTPS://*', 'Http://*', 'Https://*'];
const NOT_APP = [...WEB_LOCATIONS, '/*', '.*', '?*', '#*', '*=http*', '*=//*'];
const DYNAMIC_IDS = [1, 2, 3, 4, 5];
const NET_KNOWN = 6, NET_WATCH = 7;
const BOUNCE_MS = 10000;
const WATCH_MS = 15000;    // Chromium's navigation-chain timeout
const MAX_WEB_EXCLUDES = 250;

const settings = () => chrome.storage.local.get(SDL.DEFAULTS);
const askUrl = (kind) => chrome.runtime.getURL('ask.html') + '?k=' + kind + '#';

// ---------------- static rules ----------------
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
  let netOk = true;
  for (const r of rules) {
    // one by one: older Chromium (< 128) rejects responseHeaders conditions; keep the rest
    try { await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [r.id], addRules: [r] }); }
    catch (e) { console.warn(`rule ${r.id} unavailable:`, e.message); if (r.condition.responseHeaders) netOk = false; }
  }
  const keep = new Set(rules.map((r) => r.id));
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: DYNAMIC_IDS.filter((id) => !keep.has(id)) });
  if (rules.some((r) => r.condition.responseHeaders)) {
    // Without redirect rules a redirect could still open an app, so the pages keep every
    // other site in the browser instead (bridge.js: routeAll).
    const { _netRules } = await chrome.storage.local.get('_netRules');
    if (_netRules !== netOk) await chrome.storage.local.set({ _netRules: netOk });
  }
  await syncNetRule(s);
}

// ---------------- redirect hops to web URLs ----------------
// On Android the app is chosen when the browser receives the 302 (before any request to the
// new URL is made, so a rule on that new request would be too late). These rules act on the
// 302 response itself and send it to ask.html:
//   NET_KNOWN  Location: a site known to have an app, any tab
//   NET_WATCH  Location: any site not known to be app-free, only in tabs where you tapped
//              in the last 15 s (a redirect chain only opens apps if a tap started it);
//              ask.html checks the site and goes on at once if it has no app
// Tabs the extension is loading itself (bounce) are excluded for a moment: a chain the
// browser started never opens an app.
const hostGlobs = (entry) => {
  const i = entry.indexOf('/');
  const d = i < 0 ? entry : entry.slice(0, i);
  const p = i < 0 ? '' : entry.slice(i);
  return p
    ? [`http*://${d}${p}*`, `http*://*.${d}${p}*`, `http*://${d}:*${p}*`, `http*://*.${d}:*${p}*`]
    : [`http*://${d}`, `http*://${d}/*`, `http*://${d}:*`, `http*://*.${d}`, `http*://*.${d}/*`, `http*://*.${d}:*`];
};
const exactHostGlobs = (h) => [`http*://${h}`, `http*://${h}/*`, `http*://${h}:*`, `http*://${h}?*`];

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
      const snap = await AppLinks.snapshot();
      const toAsk = { type: 'redirect', redirect: { regexSubstitution: askUrl('hop') + '\\0' } };
      const allowed = s.allowSites.length ? { excludedInitiatorDomains: s.allowSites } : {};
      // sites with an app, minus the ones you said "always open in app" for (then the app
      // opens as it would without the extension) and apps found not to be installed
      const lookup = (h) => snap.entries[h];
      const appHosts = [], webHosts = [];
      const noManual = { ...s, appHostsManual: [] };
      for (const h of snap.hosts) {
        const v = SDL.verdictFor('https://' + h + '/', noManual, lookup);
        if (v.verdict === 'app') { if (s.appChoices[SDL.choiceKey(v)] !== 'app') appHosts.push(h); }
        else if (v.verdict === 'web' && !SDL.listEntryFor('https://' + h + '/', s.appHostsManual)) webHosts.push(h);
      }
      const manual = s.appHostsManual.map((e) => String(e).trim().toLowerCase()).filter(Boolean).filter((e) => s.appChoices[e] !== 'app');
      const locs = [...appHosts.flatMap(exactHostGlobs), ...manual.flatMap(hostGlobs)];
      if (locs.length) {
        // A redirect inside a site with an app (youtube.com -> m.youtube.com) is not a new app.
        const own = [...appHosts, ...manual.filter((e) => !e.includes('/'))];
        addRules.push({
          id: NET_KNOWN, priority: 1, action: toAsk,
          condition: {
            regexFilter: '^.*$', resourceTypes: ['main_frame'], ...allowed,
            excludedRequestDomains: [...s.allowSites, ...own],
            responseHeaders: [{ header: 'location', values: locs }],
            ...(pass.length ? { excludedTabIds: pass } : {}),
          },
        });
      }
      if (watch.length) {
        const web = webHosts.slice(0, MAX_WEB_EXCLUDES);
        addRules.push({
          id: NET_WATCH, priority: 1, action: toAsk,
          condition: {
            regexFilter: '^.*$', resourceTypes: ['main_frame'], tabIds: watch, requestMethods: ['get', 'head'], ...allowed,
            ...(s.allowSites.length ? { excludedRequestDomains: s.allowSites } : {}),
            responseHeaders: [{ header: 'location', values: WEB_LOCATIONS }],
            ...(web.length ? { excludedResponseHeaders: [{ header: 'location', values: web.flatMap(exactHostGlobs) }] } : {}),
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
// new assetlinks results change the rules (debounced)
let netTimer = null;
AppLinks.onResult(() => { clearTimeout(netTimer); netTimer = setTimeout(() => syncNetRule(), 250); });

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
// A tab opened by a tapped page (target=_blank, window.open) continues that tap's chain.
chrome.tabs.onCreated.addListener(async (tab) => {
  if (tab.openerTabId == null) return;
  const { watchTabs = {} } = await chrome.storage.session.get('watchTabs');
  const left = (watchTabs[tab.openerTabId] || 0) - Date.now();
  if (left > 0) await setTabTimer('watchTabs', tab.id, left);
});

chrome.runtime.onInstalled.addListener(async () => {
  const cur = await chrome.storage.local.get(null);
  const set = {};
  for (const k in SDL.DEFAULTS) if (!(k in cur)) set[k] = SDL.DEFAULTS[k];
  // v2: a hand-edited list of app sites becomes "always treat as app"
  if (Array.isArray(cur.appDomains) && !cur.appHostsManual) set.appHostsManual = cur.appDomains;
  await chrome.storage.local.remove(['routeVia', 'appDomains'].filter((k) => k in cur));
  if (Object.keys(set).length) await chrome.storage.local.set(set);
  await syncRules();
});
chrome.runtime.onStartup.addListener(syncRules);
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local') return;
  if (ch.enabled || ch.blockRedirects || ch.allowSites) return syncRules();
  if (ch.appLinks || ch.appChoices || ch.appHostsManual || ch.neverAsk || ch.notInstalled) syncNetRule();
});

// ---------------- bounce ----------------
// "Stay in browser" for a site with an app. Android opens an https link in an app only when
// the navigation chain was started by a tap in the page; a navigation the browser starts
// (here: the extension loading the URL into the tab) never opens one, and neither does any
// redirect that follows from it.
async function bounce(tabId, url, { newTab = false, openerTab } = {}) {
  if (!SDL.isWeb(url)) return { ok: false };
  if (newTab) {
    const t = await chrome.tabs.create({ url: 'about:blank', openerTabId: openerTab?.id, index: openerTab ? openerTab.index + 1 : undefined, active: true });
    tabId = t.id;
  }
  await passTab(tabId);
  await chrome.tabs.update(tabId, { url });
  return { ok: true };
}

// ---------------- "Open app" when the app isn't installed ----------------
// "Open" sends an intent with the page as its browser_fallback_url. If Android loads that
// fallback into the tab instead of opening an app, the app isn't installed: stop asking.
const opening = new Map(); // tabId -> { url, key, time }
const noHash = (u) => String(u || '').split('#')[0];
async function maybeNotInstalled(tabId, url) {
  const o = opening.get(tabId);
  if (!o || noHash(url) !== noHash(o.url)) return;
  opening.delete(tabId);
  if (Date.now() - o.time > 5000) return;
  const { notInstalled = {} } = await chrome.storage.local.get('notInstalled');
  await chrome.storage.local.set({ notInstalled: { ...notInstalled, [o.key]: Date.now() } });
}

// ---------------- where a caught redirect pointed ----------------
// The rules above can only pass the redirecting URL to ask.html; the Location header
// (the app link or site) is read here so ask.html can offer "Open".
// It also keeps what the real redirect would have carried on, so the page after it gets the
// same request (sign-in and verification links check these):
//   the original request's Referer, and the URL #fragment, which a redirect without one inherits.
const lastRedirect = new Map(); // tabId -> { src, target, referer, time }
const referers = new Map(); // requestId -> Referer sent
chrome.webRequest.onSendHeaders.addListener((d) => {
  if (d.tabId < 0) return;
  ctxSent(d.tabId, d.url);
  const h = (d.requestHeaders || []).find((x) => x.name.toLowerCase() === 'referer');
  if (h) referers.set(d.requestId, h.value); else referers.delete(d.requestId);
}, { urls: ['<all_urls>'], types: ['main_frame'] }, ['requestHeaders', 'extraHeaders']);
chrome.webRequest.onCompleted.addListener((d) => referers.delete(d.requestId), { urls: ['<all_urls>'], types: ['main_frame'] });
chrome.webRequest.onErrorOccurred.addListener((d) => referers.delete(d.requestId), { urls: ['<all_urls>'], types: ['main_frame'] });

chrome.webRequest.onHeadersReceived.addListener(async (d) => {
  if (d.statusCode < 300 || d.statusCode > 399 || d.tabId < 0) return;
  const loc = (d.responseHeaders || []).find((h) => h.name.toLowerCase() === 'location');
  if (!loc || !loc.value) return;
  let target;
  try { target = new URL(loc.value, d.url).href; } catch { target = loc.value; }
  if (SDL.isWeb(target) && !target.includes('#')) {
    // request URLs usually drop the #fragment; the tab's pending URL still has it
    const tab = await chrome.tabs.get(d.tabId).catch(() => null);
    const p = tab && (tab.pendingUrl || '');
    if (p.includes('#') && noHash(p) === noHash(d.url)) target += p.slice(p.indexOf('#'));
  }
  const r = { src: d.url, target, referer: referers.get(d.requestId) || '', time: Date.now() };
  lastRedirect.set(d.tabId, r);
  chrome.storage.session.get('redirects').then(({ redirects = {} }) => {
    redirects[d.tabId] = r;
    chrome.storage.session.set({ redirects });
  });
  // start looking the target up while the browser is still busy
  if (SDL.isWeb(target)) AppLinks.prefetch(target);
}, { urls: ['<all_urls>'], types: ['main_frame'] }, ['responseHeaders']);

async function redirectInfo(tabId, src) {
  for (let i = 0; i < 20; i++) {
    let r = lastRedirect.get(tabId);
    if (!r) r = ((await chrome.storage.session.get('redirects')).redirects || {})[tabId];
    if (r && (!src || r.src === src)) { await keepReferer(tabId, r); return r; }
    await new Promise((res) => setTimeout(res, 50));
  }
  return null;
}

// The page continues to the target itself (ask.js), which sends no Referer: put back the one
// the real redirect would have sent, for that tab and URL only, until it is requested.
// shortcut: Sec-Fetch-Site/initiator and document.referrer can't be set by an extension; they read
// as browser-initiated. Upgrade only if a site is found that checks them.
// shortcut: if the worker restarts before cleanup, the rule stays until the next caught redirect
// in that tab or a browser restart; harmless (same tab, same URL, the referrer it really had).
const CTX_ID = (tabId) => 1000 + tabId; // one session rule per tab (ids 1-7 are the rules above)
const ctxTimers = new Map(); // tabId -> { url, timer }
async function keepReferer(tabId, r) {
  if (!r.referer || !SDL.isWeb(r.target)) return;
  const url = noHash(r.target);
  const rule = {
    id: CTX_ID(tabId), priority: 3,
    condition: { tabIds: [tabId], resourceTypes: ['main_frame'], regexFilter: '^' + url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(#.*)?$' }, // request URLs may keep the #fragment
    action: { type: 'modifyHeaders', requestHeaders: [{ header: 'referer', operation: 'set', value: r.referer }] },
  };
  try { await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [rule.id], addRules: [rule] }); }
  catch (e) { return console.warn('referer rule unavailable:', e.message); } // e.g. URL too long for a regex rule
  clearTimeout(ctxTimers.get(tabId)?.timer);
  ctxTimers.set(tabId, { url, timer: setTimeout(() => dropReferer(tabId), BOUNCE_MS) });
}
function dropReferer(tabId) {
  const c = ctxTimers.get(tabId);
  if (!c) return;
  clearTimeout(c.timer);
  ctxTimers.delete(tabId);
  chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [CTX_ID(tabId)] }).catch(() => {});
}
const ctxSent = (tabId, url) => { const c = ctxTimers.get(tabId); if (c && c.url === noHash(url)) setTimeout(() => dropReferer(tabId), 0); };

// ---------------- prompts in pages the extension shows itself ----------------
// (popups a page drove itself: ask.html?k=t&t=<token>)
async function askToken(info) {
  const t = crypto.randomUUID();
  const { askTokens = {} } = await chrome.storage.session.get('askTokens');
  for (const k in askTokens) if (Date.now() - askTokens[k].time > 120000) delete askTokens[k];
  askTokens[t] = { info, time: Date.now() };
  await chrome.storage.session.set({ askTokens });
  return { url: chrome.runtime.getURL('ask.html') + '?k=t&t=' + t };
}
async function askInfo(t) {
  const { askTokens = {} } = await chrome.storage.session.get('askTokens');
  const e = askTokens[t];
  if (!e) return null;
  delete askTokens[t];
  await chrome.storage.session.set({ askTokens });
  return e.info;
}

// ---------------- site icons for the prompt ----------------
let defaultIcon = null;
async function iconData(pageUrl) {
  if (!SDL.isWeb(pageUrl)) return null;
  const get = async (u) => {
    const r = await fetch(chrome.runtime.getURL('/_favicon/') + '?pageUrl=' + encodeURIComponent(u) + '&size=64');
    if (!r.ok) return null;
    const b = new Uint8Array(await r.arrayBuffer());
    let s = '';
    for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return 'data:' + (r.headers.get('content-type') || 'image/png') + ';base64,' + btoa(s);
  };
  try {
    if (defaultIcon === null) defaultIcon = (await get('https://sdl-no-such-site.invalid/')) || '';
    let icon = await get(pageUrl);
    if (!icon || icon === defaultIcon) icon = await get(new URL(pageUrl).origin + '/');
    return icon && icon !== defaultIcon ? icon : null;
  } catch { return null; }
}

// ---------------- log / badge ----------------
async function record(info, tabId) {
  const { log = [], counts = {} } = await chrome.storage.session.get(['log', 'counts']);
  log.unshift({ ...info, time: Date.now(), tabId });
  log.length = Math.min(log.length, LOG_MAX);
  if (tabId >= 0) counts[tabId] = (counts[tabId] || 0) + 1;
  await chrome.storage.session.set({ log, counts });
  if (tabId >= 0) {
    chrome.action.setBadgeBackgroundColor({ tabId, color: '#6750a4' }).catch(() => {});
    chrome.action.setBadgeText({ tabId, text: String(counts[tabId]) }).catch(() => {});
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg.type !== 'string') return;
  const tab = sender.tab || (msg.tabId != null ? { id: msg.tabId, index: 0 } : null);
  const reply = (p) => { Promise.resolve(p).then(sendResponse, (e) => sendResponse({ ok: false, error: String(e && e.message) })); return true; };
  switch (msg.type) {
    case 'classify':
      return reply(settings().then((s) => AppLinks.classify(msg.url, s)));
    case 'prefetch':
      AppLinks.prefetch(msg.url);
      return;
    case 'bounce':
      if (!tab) return;
      return reply(bounce(tab.id, msg.url, { newTab: !!msg.newTab, openerTab: sender.tab }));
    case 'pass': // let the tab's own navigation through (remembered "open in app")
      if (!tab) return;
      return reply(passTab(tab.id, 5000).then(() => ({ ok: true })));
    case 'watch': // a tap in the page
      if (!tab) return;
      return reply(watchTab(tab.id).then(() => ({ ok: true })));
    case 'opening': // "Open" was chosen for an App Link
      if (!tab) return;
      opening.set(tab.id, { url: msg.url, key: msg.key, time: Date.now() });
      return reply({ ok: true });
    case 'redirect-info':
      return reply(redirectInfo(msg.tabId, msg.src));
    case 'ask-token':
      return reply(askToken(msg.info));
    case 'ask-info':
      return reply(askInfo(msg.t));
    case 'icon':
      return reply(iconData(msg.url));
    case 'forget-applinks':
      return reply(AppLinks.forget(msg.host).then(() => syncNetRule()).then(() => ({ ok: true })));
    case 'blocked':
      if (!tab || tab.id < 0) return;
      record(msg.info, tab.id);
      return;
    case 'prompt-top': // from a frame: the top frame of the tab asks
      if (!sender.tab) return;
      chrome.tabs.sendMessage(sender.tab.id, { type: 'show-prompt', info: msg.info }, { frameId: 0 }).catch(() => {});
      return;
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, change, tab) => {
  if (change.url) maybeNotInstalled(tabId, change.url);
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
  opening.delete(tabId);
  lastRedirect.delete(tabId);
  dropReferer(tabId);
  const st = await chrome.storage.session.get(['counts', 'redirects', 'watchTabs']);
  for (const k of ['counts', 'redirects', 'watchTabs']) if (st[k] && st[k][tabId]) { delete st[k][tabId]; await chrome.storage.session.set({ [k]: st[k] }); }
  unpassTab(tabId);
});
