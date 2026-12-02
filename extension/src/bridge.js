// Isolated-world content script: owns settings and the "Open in app?" prompt, and talks to
// the MAIN-world guard over a private MessagePort.
(() => {
  'use strict';
  if (window.__sdlBridge) return;
  window.__sdlBridge = true;

  const isTop = window === window.top;
  const topHost = (() => {
    if (isTop) return location.hostname;
    try { return window.top.location.hostname; } catch {}
    const ao = location.ancestorOrigins;
    if (ao && ao.length) { try { return new URL(ao[ao.length - 1]).hostname; } catch {} }
    try { return new URL(document.referrer).hostname; } catch { return location.hostname; }
  })();

  const { port1, port2 } = new MessageChannel();
  window.postMessage({ __sdlPort: true }, '*', [port2]);

  let settings = { ...SDL.DEFAULTS };
  let routeAll = false; // old Chromium without redirect rules: keep every other site in the browser
  const cache = {};     // host -> assetlinks result
  let resolveReady;
  const ready = new Promise((r) => (resolveReady = r));
  const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
  const send = (msg) => (alive() ? chrome.runtime.sendMessage(msg) : Promise.reject(new Error('extension reloaded')));
  const siteAllowed = () => settings.allowSites.includes(topHost);
  const active = () => settings.enabled && !siteAllowed();
  const DAY = 864e5;
  const fresh = (e) => e && Date.now() - e.t < (e.e ? 6e5 : e.a ? 7 * DAY : DAY);

  // remembered per-site scheme choices: "<site>|<scheme or package>"
  const schemeChoice = (url) => settings.schemeChoices[topHost + '|' + SDL.schemeKey(url)];
  function pushConfig() {
    const allowSchemes = [];
    for (const k in settings.schemeChoices) {
      const i = k.indexOf('|');
      if (k.slice(0, i) === topHost && settings.schemeChoices[k] === 'app') allowSchemes.push(k.slice(i + 1));
    }
    const c = {};
    for (const h in cache) if (fresh(cache[h])) c[h] = cache[h];
    port1.postMessage({
      type: 'config', enabled: active(), appLinks: settings.appLinks,
      gestureSchemes: settings.gestureSchemes ? SDL.GESTURE_SCHEMES : [], allowSchemes,
      neverAsk: settings.neverAsk, appHostsManual: settings.appHostsManual, notInstalled: settings.notInstalled,
      appChoices: settings.appChoices, routeAll, cache: c,
    });
  }
  chrome.storage.local.get(null).then((all) => {
    for (const k in SDL.DEFAULTS) settings[k] = k in all ? all[k] : SDL.DEFAULTS[k];
    routeAll = all._netRules === false;
    for (const k in all) if (k.startsWith(SDL.AL_PREFIX)) cache[k.slice(SDL.AL_PREFIX.length)] = all[k];
    pushConfig();
    resolveReady();
    // the page's own site: same-site links that open a new tab are decided at once
    if (isTop && /^https?:$/.test(location.protocol)) send({ type: 'prefetch', url: location.href }).catch(() => {});
  });
  let cacheDelta = null;
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local') return;
    let cfgChanged = false;
    for (const k in ch) {
      if (k.startsWith(SDL.AL_PREFIX)) {
        const h = k.slice(SDL.AL_PREFIX.length);
        cacheDelta = cacheDelta || { set: {}, del: [] };
        if (ch[k].newValue) { cache[h] = ch[k].newValue; cacheDelta.set[h] = ch[k].newValue; } else { delete cache[h]; cacheDelta.del.push(h); }
      } else if (k in SDL.DEFAULTS) {
        settings[k] = ch[k].newValue ?? SDL.DEFAULTS[k];
        cfgChanged = true;
      } else if (k === '_netRules') {
        routeAll = ch[k].newValue === false;
        cfgChanged = true;
      }
    }
    if (cfgChanged) pushConfig();
    if (cacheDelta) {
      port1.postMessage({ type: 'cache', ...cacheDelta });
      cacheDelta = null;
    }
  });

  // what this page tried and was refused: not asked again while it stays open
  const dismissed = new Set();
  const log = (info) => send({ type: 'blocked', info: { host: topHost, page: location.href, ...info } }).catch(() => {});

  // ---- messages from the page guard ----
  port1.onmessage = async (e) => {
    const d = e.data;
    if (!d || typeof d.type !== 'string') return;
    await ready;
    if (d.type === 'route') return onRoute(d);
    if (d.type === 'blocked') return onBlocked(d);
  };
  const toGuard = (m) => port1.postMessage(m);
  const proceed = (id) => toGuard({ type: 'proceed', id });
  const drop = (id) => toGuard({ type: 'drop', id });

  // ---------------- custom schemes (intent:, market:, fb: ...) ----------------
  async function onBlocked(d) {
    if (!alive()) return proceed(d.id);
    if (!active()) return proceed(d.id); // (held before the settings arrived; protection is off here)
    const choice = schemeChoice(d.url);
    if (choice === 'app') return proceed(d.id);
    const info = { url: d.url, vector: d.vector, gesture: d.gesture, fallback: SDL.fallbackFor(d.url), kind: 'scheme' };
    log(info);
    if (choice === 'browser' || dismissed.has(d.url)) return drop(d.id);
    if (d.popup) return askInPopup(d.id, info);
    if (!isTop) { drop(d.id); return send({ type: 'prompt-top', info: { ...info, host: topHost } }).catch(() => {}); }
    schemePrompt(info, d.id);
  }

  async function schemePrompt(info, id) {
    if (settings.mode === 'silent') return id && drop(id);
    if (SDLSheet.isOpen() && current && current.url === info.url) { if (id) drop(id); return SDLSheet.bump(); }
    const app = SDL.appName(info.url);
    const site = topHost || 'This site';
    current = { url: info.url };
    if (settings.mode === 'block') {
      const r = await SDLSheet.notice({ text: `Blocked ${site} from opening ${app.name}`, actionLabel: 'Open' });
      current = null;
      if (r === 'action') return toGuard({ type: 'open', id, url: info.url });
      return id && drop(id);
    }
    const r = await SDLSheet.ask({
      kind: 'scheme', title: `${site} wants to open %s`, strong: app.name, subtitle: app.detail,
      url: info.url, letter: (app.name.replace(/^(an?|the|your) /, '')[0] || '↗').toUpperCase(),
      openLabel: 'Open', stayLabel: info.fallback ? 'Stay in browser' : 'Cancel',
      rememberLabel: `Remember my choice for ${site}`,
    });
    current = null;
    if (r.act === 'open') {
      if (r.remember) await rememberScheme(info.url, 'app');
      return toGuard({ type: 'open', id, url: info.url });
    }
    if (id) drop(id);
    dismissed.add(info.url);
    if (r.act === 'stay') {
      if (r.remember) await rememberScheme(info.url, 'browser');
      if (info.fallback) send({ type: 'bounce', url: info.fallback }).catch(() => {});
    }
  }
  let current = null;

  async function rememberScheme(url, v) {
    const { schemeChoices = {} } = await chrome.storage.local.get('schemeChoices');
    await chrome.storage.local.set({ schemeChoices: { ...schemeChoices, [topHost + '|' + SDL.schemeKey(url)]: v } });
  }

  // ---------------- https App Links ----------------
  async function onRoute(d) {
    if (!alive()) return proceed(d.id);
    if (!active() || !settings.appLinks) return proceed(d.id);
    let v = d.verdict === 'app' ? { verdict: 'app', domain: d.domain, packages: d.packages || [], manual: d.manual } : null;
    if (!v) v = await send({ type: 'classify', url: d.url }).catch(() => ({ verdict: 'web' }));
    if (!v || v.verdict !== 'app') {
      if (!routeAll) return proceed(d.id);
      drop(d.id);
      return send({ type: 'bounce', url: d.url, newTab: d.newTab }).catch(() => proceed(d.id));
    }
    const key = SDL.choiceKey(v);
    const choice = settings.appChoices[key];
    const info = { url: d.url, vector: 'app-link:' + d.vector, gesture: d.gesture, kind: 'app', domain: v.domain, key, packages: v.packages, newTab: d.newTab };
    if (choice === 'app') {
      // remembered: let the page's own navigation through, as if the extension weren't here
      await send({ type: 'pass' }).catch(() => {});
      return proceed(d.id);
    }
    log(info);
    const stay = () => { drop(d.id); return send({ type: 'bounce', url: d.url, newTab: d.newTab, top: d.top }).catch(() => {}); };
    if (choice === 'browser' || settings.mode !== 'ask' || dismissed.has(d.url)) {
      if (settings.mode === 'block' && choice !== 'browser') notifyBlocked(info);
      return stay();
    }
    if (d.popup) return askInPopup(d.id, info);
    if (!isTop) {
      // a frame navigating the whole page: the top frame asks
      drop(d.id);
      return send({ type: 'prompt-top', info: { ...info, host: topHost } }).catch(() => {});
    }
    appPrompt(info, d.id);
  }

  async function appPrompt(info, id) {
    if (SDLSheet.isOpen() && current && current.url === info.url) { if (id) drop(id); return SDLSheet.bump(); }
    current = { url: info.url };
    const app = SDL.appName(info.url, info.packages);
    const icon = await Promise.race([send({ type: 'icon', url: info.url }).catch(() => null), new Promise((r) => setTimeout(r, 250, null))]);
    const r = await SDLSheet.ask({
      kind: 'app', title: 'Open in %s?', strong: app.name, subtitle: SDL.hostOf(info.url).replace(/^www\./, ''),
      url: info.url, icon, letter: app.name[0].toUpperCase(),
      openLabel: 'Open', stayLabel: 'Stay in browser', rememberLabel: `Remember my choice for ${info.key}`,
    });
    current = null;
    if (r.act === 'open') {
      if (r.remember) await rememberApp(info.key, 'app');
      return openApp(info, id);
    }
    dismissed.add(info.url);
    if (r.act === 'stay') {
      if (r.remember) await rememberApp(info.key, 'browser');
      if (id) drop(id);
      return send({ type: 'bounce', url: info.url, newTab: info.newTab }).catch(() => {});
    }
    if (id) drop(id); // dismissed: stay on this page
  }

  // Ask Android for the app explicitly, with the page as the fallback when it isn't installed
  // (which the extension then remembers).
  async function openApp(info, id) {
    const pkg = info.packages && info.packages.length === 1 ? info.packages[0] : '';
    await send({ type: 'opening', url: info.url, key: info.key }).catch(() => {});
    toGuard({ type: 'open', id, url: SDL.intentForWeb(info.url, pkg) });
  }

  async function rememberApp(key, v) {
    const { appChoices = {} } = await chrome.storage.local.get('appChoices');
    await chrome.storage.local.set({ appChoices: { ...appChoices, [key]: v } });
  }

  function notifyBlocked(info) {
    if (!isTop) return;
    const app = SDL.appName(info.url, info.packages);
    SDLSheet.notice({ text: `Opened in the browser instead of ${app.name}`, actionLabel: 'Open app' }).then((r) => {
      if (r === 'action') openApp(info, null);
    });
  }

  // A popup the page opened and drove itself (open('') then w.location = ...): ask there.
  async function askInPopup(id, info) {
    const r = await send({ type: 'ask-token', info: { ...info, host: topHost } }).catch(() => null);
    if (r && r.url) toGuard({ type: 'open', id, url: r.url }); else drop(id);
  }

  // A tap starts a navigation chain that can open apps for 15 s, including through server
  // redirects. Tell the background right away (before the tap's navigation reaches the
  // server) so it watches this tab's redirects; and start looking up the tapped link.
  const prefetched = new Set();
  const onInput = (e) => {
    if (!e.isTrusted || !alive()) return;
    if (!settings.enabled || !settings.appLinks || siteAllowed()) return;
    const tap = e.type === 'pointerdown' || e.type === 'touchstart' || e.type === 'mousedown' || (e.type === 'keydown' && (e.key === 'Enter' || e.key === ' '));
    if (tap) send({ type: 'watch' }).catch(() => {});
    const t = e.composedPath ? e.composedPath()[0] : e.target;
    const a = t && t.closest ? t.closest('a[href],area[href]') : null;
    if (!a || !/^https?:/i.test(a.href)) return;
    const h = SDL.hostOf(a.href);
    if (prefetched.has(h) || fresh(cache[h])) return;
    prefetched.add(h);
    send({ type: 'prefetch', url: a.href }).catch(() => {});
  };
  for (const t of ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'mouseover', 'focusin']) addEventListener(t, onInput, { capture: true, passive: true });

  // Prompts relayed from frames of this page by the background.
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== 'show-prompt' || !isTop) return;
    ready.then(() => {
      if (!active()) return;
      const info = msg.info;
      if (dismissed.has(info.url)) return;
      if (info.kind === 'app') appPrompt(info, null);
      else if (schemeChoice(info.url) !== 'browser') schemePrompt(info, null);
    });
  });
})();
