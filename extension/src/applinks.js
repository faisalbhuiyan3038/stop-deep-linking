// Which sites have an Android app that opens their links? (Service worker only.)
//
// Android opens an https link in an app without asking only when the app's link is
// *verified*: the site publishes /.well-known/assetlinks.json naming the app with the
// relation "delegate_permission/common.handle_all_urls" (Android App Links). Android checks
// that file when the app is installed; the extension checks the same file, so it knows
// which sites can open an app, with no built-in list. (It can't know whether the app is
// installed; see "not installed" in background.js.)
//
// Results are cached in chrome.storage.local, one key per host ("al:<host>"):
//   { a: 1|0  app found, p: [packages], n: 1  no file at all, e: 1  fetch failed, t: time }
var AppLinks = (() => {
  const DAY = 864e5;
  const TTL_APP = 7 * DAY, TTL_WEB = DAY, TTL_ERR = 10 * 60e3;
  const TIMEOUT = 1500;
  const MAX = 2000;
  const RELATION = 'delegate_permission/common.handle_all_urls';

  let mem = null;          // host -> entry
  let loading = null;
  const inflight = new Map();
  const listeners = new Set();

  async function load() {
    if (mem) return mem;
    if (!loading) {
      loading = chrome.storage.local.get(null).then((all) => {
        mem = {};
        for (const k in all) if (k.startsWith(SDL.AL_PREFIX)) mem[k.slice(SDL.AL_PREFIX.length)] = all[k];
        return mem;
      });
    }
    return loading;
  }
  const fresh = (e) => e && Date.now() - e.t < (e.e ? TTL_ERR : e.a ? TTL_APP : TTL_WEB);

  // The URL Android fetches: https, default port. (A sample URL on a non-default port keeps
  // its scheme and port, so sites on other ports and local test servers work.)
  function fileUrl(host, sample) {
    try {
      const u = new URL(sample);
      const h = u.hostname.toLowerCase();
      if ((h === host || h.endsWith('.' + host)) && u.port) return `${u.protocol}//${host}:${u.port}/.well-known/assetlinks.json`;
    } catch {}
    return `https://${host}/.well-known/assetlinks.json`;
  }

  function parse(json) {
    const pk = new Set();
    for (const s of Array.isArray(json) ? json : []) {
      if (!s || !Array.isArray(s.relation) || !s.relation.includes(RELATION)) continue;
      const t = s.target || {};
      if (t.namespace === 'android_app' && typeof t.package_name === 'string') pk.add(t.package_name);
    }
    return [...pk];
  }

  async function fetchHost(host, sample) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT);
    try {
      // Android does not follow redirects for this file, so neither do we.
      const r = await fetch(fileUrl(host, sample), { credentials: 'omit', redirect: 'error', cache: 'no-cache', signal: ctl.signal });
      if (!r.ok) return { a: 0, p: [], n: 1, t: Date.now() };
      let json;
      try { json = JSON.parse(await r.text()); } catch { return { a: 0, p: [], n: 1, t: Date.now() }; }
      const p = parse(json);
      return { a: p.length ? 1 : 0, p, t: Date.now() };
    } catch {
      // offline, timeout, TLS or redirect: unknown, try again soon (treated as "no app")
      return { a: 0, p: [], n: 1, e: 1, t: Date.now() };
    } finally { clearTimeout(timer); }
  }

  async function ensure(host, sample) {
    await load();
    if (fresh(mem[host])) return mem[host];
    if (inflight.has(host)) return inflight.get(host);
    const p = fetchHost(host, sample).then(async (e) => {
      inflight.delete(host);
      const old = mem[host];
      mem[host] = e;
      if (!old || old.a !== e.a || old.n !== e.n || String(old.p) !== String(e.p) || Date.now() - old.t > DAY / 2) {
        await chrome.storage.local.set({ [SDL.AL_PREFIX + host]: e });
        prune();
      }
      for (const fn of listeners) fn(host, e);
      return e;
    });
    inflight.set(host, p);
    return p;
  }

  let pruneTimer = null;
  function prune() {
    clearTimeout(pruneTimer);
    pruneTimer = setTimeout(async () => {
      const hosts = Object.keys(mem);
      const stale = hosts.filter((h) => !fresh(mem[h]) && Date.now() - mem[h].t > 30 * DAY);
      if (hosts.length - stale.length > MAX) {
        const rest = hosts.filter((h) => !stale.includes(h)).sort((x, y) => mem[x].t - mem[y].t);
        stale.push(...rest.slice(0, rest.length - MAX));
      }
      if (!stale.length) return;
      for (const h of stale) delete mem[h];
      await chrome.storage.local.remove(stale.map((h) => SDL.AL_PREFIX + h));
    }, 5000);
  }

  // Decide a URL: fetches whatever is still unknown (in parallel for the host and its parents).
  async function classify(url, settings) {
    await load();
    const lookup = (h) => (fresh(mem[h]) ? mem[h] : undefined);
    let v = SDL.verdictFor(url, settings, lookup);
    if (v.verdict !== 'unknown') return v;
    await Promise.all(SDL.hostsToCheck(url).map((h) => ensure(h, url)));
    v = SDL.verdictFor(url, settings, lookup);
    return v.verdict === 'unknown' ? { verdict: 'web', domain: v.domain } : v;
  }

  // Start fetching (e.g. on touch-down, before the tap's click arrives).
  function prefetch(url) {
    if (!SDL.isWeb(url)) return;
    for (const h of SDL.hostsToCheck(url)) ensure(h, url).catch(() => {});
  }

  // Fresh results, newest first (for the declarativeNetRequest rules).
  async function snapshot() {
    await load();
    const hosts = Object.keys(mem).filter((h) => fresh(mem[h]) && !mem[h].e).sort((x, y) => mem[y].t - mem[x].t);
    const entries = {};
    for (const h of hosts) entries[h] = mem[h];
    return { hosts, entries };
  }

  async function forget(host) {
    await load();
    const keys = Object.keys(mem).filter((h) => !host || h === host || h.endsWith('.' + host));
    for (const h of keys) delete mem[h];
    await chrome.storage.local.remove(keys.map((h) => SDL.AL_PREFIX + h));
  }

  // storage changes from elsewhere (e.g. popup "forget")
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local' || !mem) return;
    for (const k in ch) {
      if (!k.startsWith(SDL.AL_PREFIX)) continue;
      const h = k.slice(SDL.AL_PREFIX.length);
      if (ch[k].newValue) mem[h] = ch[k].newValue; else delete mem[h];
    }
  });

  return { classify, prefetch, snapshot, forget, onResult: (fn) => listeners.add(fn), load };
})();
