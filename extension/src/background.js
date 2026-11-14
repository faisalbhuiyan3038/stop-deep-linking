// Service worker: badge counter, recent-attempt log, sub-frame -> top-frame
// prompt relay, and a declarativeNetRequest rule that catches HTTP redirects
// (302 Location: market://...) which never reach page JavaScript.
const DEFAULTS = { enabled: true, mode: 'ask', allowSites: [], gestureSchemes: true, blockRedirects: true, appLinks: true, routeVia: 'tab' };
const LOG_MAX = 50;

// Location header globs ('*' = any run, '?' = any single char) that point at an app.
const KNOWN_APP_LOCATIONS = ['intent:*', 'market:*', 'itms-apps:*', 'itms-appss:*', 'itms-services:*', 'android-app:*'];
// Generic "otherscheme://..." with exclusions for web and relative URLs that merely contain "://".
const ANY_SCHEME = ['*://*'];
const NOT_APP = ['http://*', 'https://*', '/*', '.*', '*=http*', '*=//*'];
const RULE_IDS = [1, 2, 3, 4, 5];

async function syncRules() {
  const { enabled, blockRedirects, allowSites } = await chrome.storage.local.get(DEFAULTS);
  const rules = [];
  const toBlocked = { type: 'redirect', redirect: { regexSubstitution: chrome.runtime.getURL('blocked.html') + '#\\0' } };
  const exceptSites = allowSites.length ? { excludedInitiatorDomains: allowSites } : {};
  if (enabled && blockRedirects) {
    const cond = (types, values, excluded) => ({
      regexFilter: '^.*$', resourceTypes: types, ...exceptSites,
      responseHeaders: [{ header: 'location', values }],
      ...(excluded ? { excludedResponseHeaders: [{ header: 'location', values: excluded }] } : {}),
    });
    rules.push(
      { id: 1, priority: 1, condition: cond(['main_frame'], KNOWN_APP_LOCATIONS), action: toBlocked },
      { id: 2, priority: 1, condition: cond(['main_frame'], ANY_SCHEME, NOT_APP), action: toBlocked },
      { id: 3, priority: 1, condition: cond(['sub_frame'], KNOWN_APP_LOCATIONS), action: { type: 'block' } },
      { id: 5, priority: 1, condition: cond(['sub_frame'], ANY_SCHEME, NOT_APP), action: { type: 'block' } },
    );
  }
  if (enabled) {
    // Iframes written straight into HTML (<iframe src="app://">) start loading before any
    // script can see them. An extra CSP only ever *narrows* a page's policy, so allowing
    // every web scheme here blocks app-scheme frames without breaking normal embeds.
    rules.push({
      id: 4, priority: 1,
      condition: { resourceTypes: ['main_frame', 'sub_frame'], ...(allowSites.length ? { excludedRequestDomains: allowSites } : {}) },
      action: { type: 'modifyHeaders', responseHeaders: [{ header: 'content-security-policy', operation: 'append',
        value: 'frame-src http: https: data: blob: about: filesystem: chrome-extension: moz-extension:' }] },
    });
  }
  for (const r of rules) {
    // add one by one: older Chromium (< 128) rejects responseHeaders conditions, keep the rest
    try { await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [r.id], addRules: [r] }); }
    catch (e) { console.warn(`rule ${r.id} unavailable:`, e.message); }
  }
  const keep = new Set(rules.map((r) => r.id));
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: RULE_IDS.filter((id) => !keep.has(id)) });
}

chrome.runtime.onInstalled.addListener(async () => {
  const cur = await chrome.storage.local.get(null);
  const missing = {};
  for (const k in DEFAULTS) if (!(k in cur)) missing[k] = DEFAULTS[k];
  if (Object.keys(missing).length) await chrome.storage.local.set(missing);
  await syncRules();
});
chrome.runtime.onStartup.addListener(syncRules);
chrome.storage.onChanged.addListener((ch, area) => {
  if (area === 'local' && (ch.enabled || ch.blockRedirects || ch.allowSites)) syncRules();
});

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

// Load an https URL as a *browser-initiated* navigation so Android's App Link
// handling doesn't send it to an installed app.
async function route({ url, newTab, via }, tab) {
  if (!/^https?:\/\//i.test(url)) return { ok: false };
  const target = via === 'bounce' ? chrome.runtime.getURL('go.html') + '#' + encodeURIComponent(url) : url;
  if (newTab) await chrome.tabs.create({ url: target, openerTabId: tab.id, index: tab.index + 1, active: true });
  else await chrome.tabs.update(tab.id, { url: target });
  return { ok: true };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'route') {
    const tab = sender.tab || (msg.tabId != null ? { id: msg.tabId, index: 0 } : null);
    if (!tab) return;
    route(msg, tab).then(sendResponse, (e) => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (!msg || msg.type !== 'blocked' || !sender.tab) return;
  const tabId = sender.tab.id;
  record(msg.info, tabId);
  if (sender.frameId !== 0) {
    chrome.tabs.sendMessage(tabId, { type: 'show-prompt', info: msg.info }, { frameId: 0 }).catch(() => {});
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, change) => {
  if (change.status !== 'loading') return;
  const { counts = {} } = await chrome.storage.session.get('counts');
  if (counts[tabId]) {
    delete counts[tabId];
    await chrome.storage.session.set({ counts });
    chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
  }
});
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const { counts = {} } = await chrome.storage.session.get('counts');
  if (counts[tabId]) { delete counts[tabId]; await chrome.storage.session.set({ counts }); }
});
