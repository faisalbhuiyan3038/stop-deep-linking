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
  let resolveReady;
  const ready = new Promise((r) => (resolveReady = r));
  const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };
  const send = (msg) => (alive() ? chrome.runtime.sendMessage(msg) : Promise.reject(new Error('extension reloaded')));
  const siteAllowed = () => settings.allowSites.includes(topHost);
  const active = () => settings.enabled && !siteAllowed();

  function pushConfig() {
    port1.postMessage({
      type: 'config',
      enabled: active(),
      gestureSchemes: settings.gestureSchemes ? SDL.GESTURE_SCHEMES : [],
      appLinks: settings.appLinks,
    });
  }
  chrome.storage.local.get(SDL.DEFAULTS).then((s) => { settings = s; pushConfig(); resolveReady(); });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local') return;
    for (const k in ch) settings[k] = ch[k].newValue ?? SDL.DEFAULTS[k];
    pushConfig();
  });

  // ---- messages from the page guard ----
  port1.onmessage = async (e) => {
    const d = e.data;
    if (!d) return;
    await ready;
    if (d.type === 'route') return onRoute(d);
    if (d.type !== 'blocked' || !alive()) return;
    if (!active()) return; // allow-listed / off: the guard replays the early attempt itself
    const info = { url: d.url, vector: d.vector, gesture: d.gesture, page: d.page, host: topHost, fallback: SDL.fallbackFor(d.url) };
    send({ type: 'blocked', info }).catch(() => {});
    if (isTop) showPrompt('scheme', info);
  };

  // A top-level navigation to another site. Ask for known app sites, otherwise load it
  // from the browser side (bounce) so it stays in the browser.
  async function onRoute(d) {
    const fail = () => port1.postMessage({ type: 'route-failed', url: d.url, newTab: d.newTab });
    if (!alive()) return fail();
    // held before the settings arrived, and protection turns out to be off here
    if (!active() || !settings.appLinks) return port1.postMessage({ type: 'proceed', url: d.url, newTab: d.newTab });
    const entry = SDL.appEntryFor(d.url, SDL.appDomains(settings));
    const choice = entry && settings.appChoices[entry];
    if (entry && choice === 'app') {
      // remembered: behave as if the extension weren't here
      await send({ type: 'pass' }).catch(() => {});
      return port1.postMessage({ type: 'proceed', url: d.url, newTab: d.newTab });
    }
    if (entry && !choice && settings.mode === 'ask') {
      send({ type: 'blocked', info: { url: d.url, vector: 'app-link:' + d.vector, gesture: d.gesture, host: topHost } }).catch(() => {});
      return showPrompt('app', { url: d.url, entry, newTab: d.newTab, host: topHost });
    }
    if (entry) send({ type: 'blocked', info: { url: d.url, vector: 'app-link:' + d.vector, gesture: d.gesture, host: topHost } }).catch(() => {});
    send({ type: 'bounce', url: d.url, newTab: d.newTab, asked: !!entry }).then((r) => { if (!r || !r.ok) fail(); }, fail);
  }

  // A tap starts a navigation chain that can open apps for 15 s, including through server
  // redirects. Tell the background right away (before the tap's navigation reaches the
  // server) so it watches this tab's redirects.
  const onInput = (e) => {
    if (!e.isTrusted || !alive()) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    if (!settings.enabled || !settings.appLinks || siteAllowed()) return;
    send({ type: 'watch' }).catch(() => {});
  };
  for (const t of ['pointerdown', 'touchstart', 'mousedown', 'keydown']) addEventListener(t, onInput, { capture: true, passive: true });

  // Attempts from sub-frames are relayed by the background to the top frame.
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'show-prompt' && isTop) ready.then(() => active() && showPrompt('scheme', msg.info));
  });

  // Arrived here through the extension's bounce, maybe via redirects: ask if this is an app site.
  if (isTop && /^https?:$/.test(location.protocol)) {
    ready.then(() => send({ type: 'landed', url: location.href })).then((r) => {
      if (r && r.landing) {
        const show = () => showPrompt('landing', { url: location.href, entry: r.entry, host: location.hostname });
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show, { once: true }); else show();
      }
    }).catch(() => {});
  }

  // ---------------- prompt UI (closed shadow DOM, mobile-first) ----------------
  let host = null, root = null, timer = null, count = 0, current = null;

  function showPrompt(kind, info) {
    if (settings.mode === 'silent' || !document.documentElement) return;
    if (kind === 'scheme' && settings.mode === 'block') kind = 'notice';
    count = current && current.info.url === info.url ? count + 1 : 1;
    current = { kind, info };
    if (!host || !host.isConnected) build();
    host.dataset.kind = kind;
    const $ = (s) => root.querySelector(s);
    const site = info.host || 'This site';
    const app = SDL.describe(info.url);
    $('.what').textContent =
      kind === 'app' ? `Open in ${app}?` :
      kind === 'landing' ? `Open this page in ${app}?` :
      kind === 'notice' ? `Blocked ${site} from opening ${app}` :
      `${site} wants to open ${app}`;
    $('.url').textContent = info.url.length > 140 ? info.url.slice(0, 140) + '…' : info.url;
    $('.count').textContent = count > 1 ? ` (×${count})` : '';
    $('.stay').textContent = kind === 'scheme' && !info.fallback ? 'Cancel' : kind === 'landing' ? 'Not now' : 'Stay in browser';
    $('.remember-label').textContent =
      kind === 'scheme' || kind === 'notice' ? `Always allow ${site} to open apps` : `Remember for ${info.entry}`;
    $('.remember input').checked = false;
    $('.remember').hidden = false;
    $('.btns').hidden = false;
    host.style.display = 'block';
    clearTimeout(timer);
    if (kind === 'notice') timer = setTimeout(hide, 6000);
  }

  function hide() { if (host) host.style.display = 'none'; current = null; count = 0; }

  async function choose(what) {
    if (!current) return;
    const { kind, info } = current;
    const remember = root.querySelector('.remember input').checked;
    hide();
    if (kind === 'scheme' || kind === 'notice') {
      if (what === 'open') {
        if (remember) await addAllowSite();
        port1.postMessage({ type: 'open', url: info.url });
      } else if (info.fallback) {
        send({ type: 'bounce', url: info.fallback, asked: true }).catch(() => {});
      }
      return;
    }
    if (remember) await rememberChoice(info.entry, what === 'open' ? 'app' : 'browser');
    if (kind === 'app') {
      if (what === 'open') {
        await send({ type: 'pass' }).catch(() => {});
        port1.postMessage({ type: 'open', url: info.url });
      } else {
        send({ type: 'bounce', url: info.url, newTab: info.newTab, asked: true }).catch(() => {});
      }
    } else if (kind === 'landing' && what === 'open') {
      // Same-host links stay in the browser on Android, so ask for the app explicitly.
      port1.postMessage({ type: 'open', url: SDL.intentForWeb(info.url) });
    }
  }
  async function addAllowSite() {
    const { allowSites = [] } = await chrome.storage.local.get('allowSites');
    if (!allowSites.includes(topHost)) await chrome.storage.local.set({ allowSites: [...allowSites, topHost] });
  }
  async function rememberChoice(entry, v) {
    const { appChoices = {} } = await chrome.storage.local.get('appChoices');
    await chrome.storage.local.set({ appChoices: { ...appChoices, [entry]: v } });
  }

  function build() {
    host = document.createElement('stop-deep-linking');
    host.style.cssText = 'all:initial;position:fixed;left:0;right:0;bottom:0;z-index:2147483647;display:block';
    root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `
      <style>
        :host{all:initial}
        .card{margin:0 auto 12px;max-width:520px;width:calc(100% - 24px);box-sizing:border-box;
          font:14px/1.4 system-ui,-apple-system,Roboto,sans-serif;color:#1b1b1f;background:#fff;
          border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,.28);padding:14px 16px}
        .row{display:flex;gap:10px;align-items:flex-start}
        .ico{flex:none;width:28px;height:28px;border-radius:50%;background:#e8eefc;color:#2754c5;
          display:grid;place-items:center;font-weight:700}
        .what{font-weight:600}
        .url{font:12px/1.3 ui-monospace,monospace;color:#5c5f6a;word-break:break-all;margin-top:2px}
        .remember{display:flex;gap:8px;align-items:center;margin-top:10px;color:#5c5f6a;font-size:13px}
        .remember input{width:18px;height:18px;margin:0}
        .btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
        [hidden]{display:none!important}
        button{font:600 14px/1.2 system-ui,sans-serif;border:0;border-radius:20px;padding:8px 6px;cursor:pointer;
          background:#eef0f4;color:#1b1b1f;min-height:44px}
        button.primary{background:#2754c5;color:#fff}
        button.x{background:none;padding:4px 8px;min-height:0;margin-left:auto;font-size:18px;color:#5c5f6a}
        @media (prefers-color-scheme:dark){
          .card{background:#26272b;color:#eceef2}.url,.remember{color:#a7abb6}
          button{background:#3a3c42;color:#eceef2}button.primary{background:#8fa8ff;color:#0f1a3a}
          .ico{background:#2e3a5c;color:#b5c7ff}button.x{color:#a7abb6}
        }
      </style>
      <div class="card" role="dialog" aria-live="polite">
        <div class="row">
          <div class="ico">↗</div>
          <div style="flex:1;min-width:0">
            <div><span class="what"></span><span class="count"></span></div>
            <div class="url"></div>
          </div>
          <button class="x" data-act="close" title="Dismiss" aria-label="Dismiss">✕</button>
        </div>
        <label class="remember"><input type="checkbox" data-act="remember"><span class="remember-label"></span></label>
        <div class="btns">
          <button class="stay" data-act="stay">Stay in browser</button>
          <button class="open primary" data-act="open">Open app</button>
        </div>
      </div>`;
    const on = (sel, fn) => root.querySelector(sel).addEventListener('click', (e) => { if (e.isTrusted) fn(); });
    on('.x', hide);
    on('.stay', () => choose('stay'));
    on('.open', () => choose('open'));
    (document.body || document.documentElement).appendChild(host);
  }
})();
