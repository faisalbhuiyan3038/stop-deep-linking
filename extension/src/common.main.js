// GENERATED from common.js by tools/sync-common.mjs: do not edit. (MAIN-world copy)
// Shared by the service worker, the content-script bridge and the extension pages.
// (Plain script, not a module: content scripts can't import.)
// It also runs in the page's MAIN world (before any page script), where guard.js takes it
// off the global object; it keeps its own URL constructor so pages can't tamper with it.
globalThis.SDL = (() => {
  const URL = globalThis.URL;
  const DEFAULTS = {
    enabled: true,
    mode: 'ask',            // 'ask' | 'block' (block + notify) | 'silent'
    allowSites: [],         // sites allowed to open any app without asking
    gestureSchemes: true,   // mailto:/tel:/sms: open when you tap them
    blockRedirects: true,   // catch server redirects to app schemes
    appLinks: true,         // ask before https links open an app (App Links)
    appHostsManual: [],     // always treat these sites as having an app ("Open supported links")
    neverAsk: [],           // never treat these sites as having an app
    appChoices: {},         // app domain -> 'app' | 'browser'      (remembered, https App Links)
    schemeChoices: {},      // "<site>|<scheme or package>" -> 'app' | 'browser'
    notInstalled: {},       // app domain -> time it was found not to be installed
  };
  const GESTURE_SCHEMES = ['mailto:', 'tel:', 'sms:'];
  // assetlinks.json key prefix in chrome.storage.local (one key per host)
  const AL_PREFIX = 'al:';

  const hostMatches = (host, d) => host === d || host.endsWith('.' + d);
  const hostOf = (url) => { try { return new URL(url).hostname.toLowerCase(); } catch { return ''; } };
  const isWeb = (url) => /^https?:\/\//i.test(String(url));

  // ---- registrable domain ("example.co.uk" for "a.b.example.co.uk") ----
  // A short list of two-level public suffixes; enough to stop the parent-domain walk at
  // the right place for the common ones.
  const SUFFIX2 = new Set(('co.uk org.uk ac.uk gov.uk me.uk ltd.uk plc.uk net.uk com.au net.au org.au edu.au gov.au ' +
    'co.nz org.nz net.nz co.in net.in org.in gov.in ac.in co.jp ne.jp or.jp ac.jp go.jp co.kr or.kr ' +
    'com.br net.br org.br gov.br com.cn net.cn org.cn gov.cn com.hk com.tw com.sg com.my com.ph com.vn ' +
    'com.bd net.bd org.bd gov.bd com.pk net.pk org.pk gov.pk com.lk com.np com.mx com.ar com.co com.pe ' +
    'com.tr com.eg com.sa com.ng co.za co.id co.th co.il co.ke com.ua com.pl github.io blogspot.com ' +
    'appspot.com herokuapp.com vercel.app netlify.app pages.dev web.app firebaseapp.com').split(' '));
  function registrable(host) {
    host = String(host || '').toLowerCase().replace(/\.$/, '');
    if (!host.includes('.') || /^[\d.]+$/.test(host) || host.includes(':')) return host;
    const p = host.split('.');
    const last2 = p.slice(-2).join('.');
    return p.length > 2 && SUFFIX2.has(last2) ? p.slice(-3).join('.') : last2;
  }
  // host, then each parent down to (and including) the registrable domain
  function hostChain(host) {
    const reg = registrable(host);
    const out = [];
    let h = host;
    while (h && h.length >= reg.length) {
      out.push(h);
      if (h === reg) break;
      h = h.slice(h.indexOf('.') + 1);
    }
    return out;
  }

  // The entry of a user list ("example.com" or "example.com/path") an http(s) URL falls under.
  function listEntryFor(url, list) {
    let u;
    try { u = new URL(url); } catch { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    const host = u.hostname.toLowerCase();
    let best = null;
    for (const raw of list || []) {
      const e = String(raw).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^\*\./, '').replace(/\/$/, '');
      if (!e) continue;
      const i = e.indexOf('/');
      const d = i < 0 ? e : e.slice(0, i);
      const path = i < 0 ? '' : e.slice(i);
      if (!hostMatches(host, d)) continue;
      if (path && !u.pathname.toLowerCase().startsWith(path)) continue;
      if (!best || e.length > best.length) best = e;
    }
    return best;
  }

  // Some hosts are shared by many apps that each claim only a few paths (assetlinks.json
  // has no paths, the apps' manifests do). For these, only the listed path prefixes open an app.
  const PATH_SCOPED = [
    [/^(www\.)?google\.[a-z.]+$/, ['/maps']],
  ];
  function pathScopeAllows(url) {
    let u;
    try { u = new URL(url); } catch { return true; }
    const h = u.hostname.toLowerCase();
    for (const [re, paths] of PATH_SCOPED) {
      if (re.test(h)) return paths.some((p) => u.pathname.startsWith(p));
    }
    return true;
  }

  /**
   * Does this http(s) URL open an app on Android? Synchronous, from what is known so far.
   *   lookup(host) -> cached assetlinks result { a: 1|0, p: [packages] } | undefined
   * Returns { verdict: 'app' | 'web' | 'unknown', domain, packages, manual }.
   */
  function verdictFor(url, s, lookup) {
    if (!isWeb(url)) return { verdict: 'web' };
    const host = hostOf(url);
    const never = listEntryFor(url, s.neverAsk);
    if (never) return { verdict: 'web', domain: never };
    const manual = listEntryFor(url, s.appHostsManual);
    if (manual) return { verdict: 'app', domain: manual, packages: [], manual: true };
    if (!pathScopeAllows(url)) return { verdict: 'web' };
    const chain = hostChain(host);
    const own = lookup(chain[0]);
    if (own === undefined) return { verdict: 'unknown', domain: chain[0] };
    let hit = own.a ? { domain: chain[0], packages: own.p || [] } : null;
    // No assetlinks.json of its own (404): a wildcard App Link ("*.example.com") is verified
    // at the parent. Ignore parents that many apps share (they claim specific hosts).
    if (!hit && own.n) {
      for (const h of chain.slice(1)) {
        const r = lookup(h);
        if (r === undefined) return { verdict: 'unknown', domain: h };
        if (r.a && (r.p || []).length <= 3) { hit = { domain: h, packages: r.p || [] }; break; }
        if (!r.n) break; // the parent has its own file without an app: stop
      }
    }
    if (!hit) return { verdict: 'web', domain: chain[0] };
    if (s.notInstalled && s.notInstalled[registrable(hit.domain)]) return { verdict: 'web', domain: hit.domain, notInstalled: true };
    return { verdict: 'app', domain: hit.domain, packages: hit.packages };
  }
  // hosts whose assetlinks.json must be known to decide a URL
  const hostsToCheck = (url) => hostChain(hostOf(url));

  // ---- intents ----
  function parseIntent(raw) {
    if (!/^intent:/i.test(raw)) return null;
    const [body, frag = ''] = String(raw).split('#Intent;');
    const p = {};
    for (const part of frag.split(';')) {
      const i = part.indexOf('=');
      if (i > 0) { try { p[part.slice(0, i)] = decodeURIComponent(part.slice(i + 1)); } catch { p[part.slice(0, i)] = part.slice(i + 1); } }
    }
    return { body: body.slice('intent:'.length), scheme: p.scheme, package: p.package, fallback: p['S.browser_fallback_url'] };
  }

  // A web URL to show instead of the app, if the link carries one.
  function fallbackFor(raw) {
    const it = parseIntent(raw);
    if (it) {
      if (it.fallback && isWeb(it.fallback)) return it.fallback;
      if (/^https?$/i.test(it.scheme || '') && it.body.startsWith('//')) return it.scheme.toLowerCase() + ':' + it.body;
      if (it.package && !it.fallback) return 'https://play.google.com/store/apps/details?id=' + encodeURIComponent(it.package);
      return null;
    }
    let u;
    try { u = new URL(raw); } catch { return null; }
    if (u.protocol === 'market:') {
      const id = u.searchParams.get('id');
      return id ? 'https://play.google.com/store/apps/details?id=' + encodeURIComponent(id) : null;
    }
    for (const k of ['url', 'link', 'fallback', 'fallback_url', 'web_url', 'u']) {
      const v = u.searchParams.get(k);
      if (v && isWeb(v)) return v;
    }
    return null;
  }

  // An intent:// URL that asks Android to open an https link in the app that handles it,
  // falling back to the web page when no such app is installed. (A plain navigation to the
  // same host would stay in the browser.)
  function intentForWeb(url, pkg) {
    const u = new URL(url);
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.slice(0, -1)};action=android.intent.action.VIEW;` +
      `category=android.intent.category.BROWSABLE;${pkg ? 'package=' + pkg + ';' : ''}S.browser_fallback_url=${encodeURIComponent(url)};end`;
  }

  // What "Remember" is keyed on for a custom scheme: the package for intents, else the scheme.
  function schemeKey(url) {
    const it = parseIntent(url);
    if (it) return it.package || (it.scheme ? it.scheme + ':' : 'intent:');
    try { return new URL(url).protocol; } catch { return String(url).split(':')[0] + ':'; }
  }

  // ---- names, for the prompt ----
  const BRANDS = {
    youtube: 'YouTube', youtu: 'YouTube', linkedin: 'LinkedIn', tiktok: 'TikTok', whatsapp: 'WhatsApp', wa: 'WhatsApp',
    paypal: 'PayPal', x: 'X', t: 'Telegram', fb: 'Facebook', instagr: 'Instagram', amzn: 'Amazon', redd: 'Reddit',
    aliexpress: 'AliExpress', soundcloud: 'SoundCloud', ebay: 'eBay', imdb: 'IMDb', github: 'GitHub', gitlab: 'GitLab',
    deviantart: 'DeviantArt', duckduckgo: 'DuckDuckGo', onedrive: 'OneDrive', icloud: 'iCloud', bsky: 'Bluesky',
    primevideo: 'Prime Video', disneyplus: 'Disney+', hotstar: 'Hotstar', snapchat: 'Snapchat', vk: 'VK', lnkd: 'LinkedIn',
  };
  const SCHEMES = {
    'fb:': 'Facebook', 'fb-messenger:': 'Messenger', 'instagram:': 'Instagram', 'twitter:': 'X', 'whatsapp:': 'WhatsApp',
    'tg:': 'Telegram', 'vnd.youtube:': 'YouTube', 'youtube:': 'YouTube', 'snssdk1128:': 'TikTok', 'snssdk1233:': 'TikTok',
    'zoomus:': 'Zoom', 'msteams:': 'Microsoft Teams', 'spotify:': 'Spotify', 'market:': 'Google Play', 'itms-apps:': 'the App Store',
    'linkedin:': 'LinkedIn', 'pinterest:': 'Pinterest', 'reddit:': 'Reddit', 'discord:': 'Discord', 'amzn:': 'Amazon',
    'mailto:': 'your email app', 'tel:': 'the Phone app', 'sms:': 'Messages', 'geo:': 'Maps', 'viber:': 'Viber',
    'skype:': 'Skype', 'slack:': 'Slack', 'line:': 'LINE', 'zalo:': 'Zalo', 'upi:': 'a UPI app', 'bitcoin:': 'a wallet app',
  };
  const cap = (s) => (BRANDS[s] || s.charAt(0).toUpperCase() + s.slice(1));
  function nameForHost(host) {
    host = String(host || '').toLowerCase();
    if (/(^|\.)play\.google\./.test(host)) return 'Google Play';
    if (/^maps\.(app\.goo\.gl|google\.)/.test(host)) return 'Google Maps';
    const sub = host.split('.')[0];
    if (/^(www|m|mobile|web|app|l|lm)$/.test(sub) || host.split('.').length <= 2) {
      const reg = registrable(host);
      return cap(reg.split('.')[0]);
    }
    if (/google\./.test(host)) return 'Google ' + cap(sub);
    return cap(registrable(host).split('.')[0]);
  }
  function nameForPackage(pkg) {
    const parts = String(pkg).split('.').filter((x) => !/^(com|org|net|android|app|apps|mobile|client|lite|ui|main|io|co|in)$/.test(x));
    return parts.length ? cap(parts[parts.length - 1]) : pkg;
  }
  // { name: "YouTube", detail: "com.google.android.youtube" }
  function appName(url, packages) {
    if (isWeb(url)) return { name: nameForHost(hostOf(url)), detail: (packages && packages[0]) || '' };
    const it = parseIntent(url);
    if (it) {
      if (it.package) return { name: nameForPackage(it.package), detail: it.package };
      if (it.scheme) return { name: SCHEMES[it.scheme.toLowerCase() + ':'] || 'an app', detail: it.scheme + '://' };
      return { name: 'an app', detail: '' };
    }
    let proto = '';
    try { proto = new URL(url).protocol.toLowerCase(); } catch {}
    return { name: SCHEMES[proto] || 'an app', detail: proto ? proto + '//' : '' };
  }
  const describe = (url, packages) => appName(url, packages).name;
  // what a remembered choice / "not installed" for an App Link is stored under
  const choiceKey = (v) => (v.manual ? v.domain : registrable(v.domain));

  return {
    DEFAULTS, GESTURE_SCHEMES, AL_PREFIX, hostMatches, hostOf, isWeb, registrable, hostChain, hostsToCheck,
    listEntryFor, verdictFor, parseIntent, fallbackFor, intentForWeb, schemeKey, appName, describe, nameForHost, choiceKey,
  };
})();
