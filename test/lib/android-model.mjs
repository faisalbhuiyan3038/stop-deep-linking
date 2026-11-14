// A model of Chrome-on-Android's ExternalNavigationHandler, i.e. the code that decides
// whether a navigation leaves the browser and opens an app. Desktop Chromium never
// launches Android apps, so tests feed the navigations it really performs (from CDP)
// through this model to see what a phone would have done.
//
// Source: chromium/src components/external_intents/android/.../ExternalNavigationHandler.java
// and RedirectHandler.java (main branch, 2026):
//
//  * Navigations form a "chain". RedirectHandler.updateNewUrlLoading():
//      isSameNavigationChain = isRedirect || (isRendererInitiated && !hasUserGesture)
//    so server redirects AND script redirects without a gesture inherit the chain
//    of the navigation that started it.
//  * navigationChainBlocksExternalNavigation(): a chain may launch an app silently only
//    if it was started by the renderer WITH a user gesture, less than 15 s ago
//    (NAVIGATION_CHAIN_TIMEOUT_MILLIS), and not by reload / back-forward.
//    Browser-initiated chains (typed URL, bookmarks, chrome.tabs.update) -> REQUIRES_PROMPT.
//  * REQUIRES_PROMPT + http(s) URL -> stays in the browser (forNoOverride).
//    REQUIRES_PROMPT + custom scheme  -> the browser shows its own "Open in app?" prompt.
//  * shouldStayWithinHost(): a renderer-initiated http(s) navigation to the same host as the
//    current page stays in the browser.
//  * isDirectFormSubmit(): a form submit (not a redirect after it) to http(s) stays.
//  * shouldBlockSubframeAppLaunches(): sub-frames can't launch apps without a gesture.
//
// Outcome per navigation: 'app' (app opens with no question asked), 'browser-prompt'
// (the browser asks), or null (stays in the browser / nothing to launch).

export const CHAIN_TIMEOUT_MS = 15000;
const WEB = /^(https?|about|data|blob|chrome-extension|chrome|edge|devtools|ws|wss|javascript):/i;
export const isExternalScheme = (url) => !WEB.test(url);

const hostOf = (url) => { try { return new URL(url).hostname; } catch { return ''; } };

/** appHosts: hostnames (and their subdomains) that an installed app claims as App Links. */
export function makeApps(appHosts) {
  return (url) => {
    if (!/^https?:/i.test(url)) return false;
    const h = hostOf(url);
    return appHosts.some((d) => h === d || h.endsWith('.' + d));
  };
}

/**
 * records: NavRecorder records in order. Returns the same records annotated with
 * { outcome, why }.
 */
export function simulate(records, isApp) {
  const chains = new Map();   // tabId -> { renderer, gesture, start }
  const lastHost = new Map(); // tabId -> host of the page currently shown
  const out = [];
  for (const r of records) {
    const ext = isExternalScheme(r.url);
    if (!r.isMain) {
      // sub-frame: only external schemes matter, and only with a gesture
      const outcome = ext ? (r.gesture ? 'app' : null) : null;
      out.push({ ...r, outcome, why: ext ? (r.gesture ? 'sub-frame with gesture' : 'sub-frame without gesture is blocked by the browser') : '' });
      continue;
    }
    const same = r.redirect || (r.renderer && !r.gesture);
    let chain = chains.get(r.tabId);
    // A new tab's first navigation opened by a page (window.open / target=_blank)
    // is renderer-initiated in the opener; the recorder marks it as such.
    if (!chain || !same) {
      chain = { renderer: r.renderer, gesture: r.gesture, start: r.time, url: r.url };
      chains.set(r.tabId, chain);
    }
    const expired = r.time - chain.start > CHAIN_TIMEOUT_MS;
    const allowed = chain.renderer && chain.gesture && !expired;
    const why = !chain.renderer ? 'chain started by the browser' : !chain.gesture ? 'chain started without a gesture' : expired ? 'chain older than 15 s' : 'chain started by a tap';
    let outcome = null;
    if (ext) {
      outcome = allowed ? 'app' : 'browser-prompt';
    } else if (isApp(r.url)) {
      const h = hostOf(r.url);
      if (!allowed) outcome = null;
      else if (r.renderer && !r.redirect && h === lastHost.get(r.tabId)) outcome = null; // shouldStayWithinHost
      else if (r.method === 'POST' && !r.redirect) outcome = null; // isDirectFormSubmit
      else outcome = 'app';
    }
    if (!ext && outcome !== 'app') lastHost.set(r.tabId, hostOf(r.url));
    out.push({ ...r, outcome, why });
  }
  return out;
}

export const describe = (r) => `${r.isMain ? '' : '[frame] '}${r.redirect ? '302 ' : ''}${r.renderer ? (r.gesture ? 'tap' : 'script') : 'browser'} -> ${r.url.slice(0, 90)}`;
