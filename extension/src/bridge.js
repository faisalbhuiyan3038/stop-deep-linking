// Isolated-world content script: owns settings and the "Ask to open" UI,
// and talks to the MAIN-world guard over a private MessagePort.
(() => {
  'use strict';
  if (window.__sdlBridge) return;
  window.__sdlBridge = true;

  const DEFAULTS = { enabled: true, mode: 'ask', allowSites: [], gestureSchemes: true, blockRedirects: true, appLinks: true, routeVia: 'tab' };
  const GESTURE_SCHEMES = ['mailto:', 'tel:', 'sms:'];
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

  let settings = { ...DEFAULTS };
  const alive = () => { try { return !!chrome.runtime?.id; } catch { return false; } };

  function pushConfig() {
    const siteAllowed = settings.allowSites.includes(topHost);
    port1.postMessage({
      type: 'config',
      enabled: settings.enabled && !siteAllowed,
      gestureSchemes: settings.gestureSchemes ? GESTURE_SCHEMES : [],
      appLinks: settings.appLinks,
    });
  }

  chrome.storage.local.get(DEFAULTS).then((s) => { settings = s; pushConfig(); });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area !== 'local') return;
    for (const k in ch) settings[k] = ch[k].newValue ?? DEFAULTS[k];
    pushConfig();
  });

  port1.onmessage = (e) => {
    const d = e.data;
    if (d && d.type === 'route') {
      // let the extension load the https URL so Android keeps it in the browser
      const fail = () => port1.postMessage({ type: 'route-failed', url: d.url, newTab: d.newTab });
      if (!alive()) return fail();
      chrome.runtime.sendMessage({ type: 'route', url: d.url, newTab: d.newTab, via: settings.routeVia })
        .then((r) => { if (!r || !r.ok) fail(); }, fail);
      return;
    }
    if (!d || d.type !== 'blocked' || !alive()) return;
    const info = { url: d.url, vector: d.vector, gesture: d.gesture, page: d.page, host: topHost, fallback: fallbackFor(d.url) };
    chrome.runtime.sendMessage({ type: 'blocked', info }).catch(() => {});
    if (isTop) showPrompt(info);
  };

  // Attempts from sub-frames are relayed by the background to the top frame.
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'show-prompt' && isTop) showPrompt(msg.info);
  });

  // Work out a web URL to show instead of the app.
  function fallbackFor(raw) {
    let u;
    try { u = new URL(raw); } catch { return null; }
    if (u.protocol === 'intent:') {
      const frag = raw.split('#Intent;')[1] || '';
      const params = {};
      for (const part of frag.split(';')) {
        const i = part.indexOf('=');
        if (i > 0) params[part.slice(0, i)] = part.slice(i + 1);
      }
      const fb = params['S.browser_fallback_url'];
      if (fb) { try { const f = decodeURIComponent(fb); if (/^https?:\/\//i.test(f)) return f; } catch {} }
      if (/^https?$/i.test(params.scheme || '')) {
        const rest = raw.slice('intent:'.length).split('#Intent;')[0];
        if (rest.startsWith('//')) return params.scheme.toLowerCase() + ':' + rest;
      }
      return null;
    }
    // Common "app link with embedded web URL" patterns: ?url=, ?link=, ?fallback=
    for (const k of ['url', 'link', 'fallback', 'fallback_url', 'web_url', 'u']) {
      const v = u.searchParams.get(k);
      if (v && /^https?:\/\//i.test(v)) return v;
    }
    return null;
  }

  // ---------------- prompt UI (closed shadow DOM, mobile-first) ----------------
  let host = null, root = null, timer = null, count = 0, current = null;

  function describe(url) {
    try {
      const u = new URL(url);
      if (u.protocol === 'intent:') {
        const pkg = /;package=([^;]+)/.exec(url);
        const scheme = /;scheme=([^;]+)/.exec(url);
        return pkg ? pkg[1] : scheme ? scheme[1] + ' app' : 'an Android app';
      }
      if (u.protocol === 'market:') return 'Play Store';
      if (u.protocol === 'itms-apps:') return 'App Store';
      return u.protocol.slice(0, -1) + ' app';
    } catch { return 'an app'; }
  }

  function showPrompt(info) {
    if (settings.mode === 'silent' || !document.documentElement) return;
    count = current && current.url === info.url ? count + 1 : 1;
    current = info;
    if (!host || !host.isConnected) build();
    root.querySelector('.what').textContent = `${info.host || 'This site'} tried to open ${describe(info.url)}`;
    root.querySelector('.url').textContent = info.url.length > 140 ? info.url.slice(0, 140) + '…' : info.url;
    root.querySelector('.count').textContent = count > 1 ? ` (×${count})` : '';
    root.querySelector('.web').hidden = !info.fallback;
    host.style.display = 'block';
    clearTimeout(timer);
    if (settings.mode === 'block') timer = setTimeout(hide, 6000);
  }

  function hide() { if (host) host.style.display = 'none'; current = null; count = 0; }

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
        .btns{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px;margin-top:12px}
        .btns [hidden]{display:none}
        button{font:600 14px/1.2 system-ui,sans-serif;border:0;border-radius:20px;padding:8px 6px;cursor:pointer;
          background:#eef0f4;color:#1b1b1f;min-height:44px}
        button.primary{background:#2754c5;color:#fff}
        button.x{background:none;padding:4px 8px;min-height:0;margin-left:auto;font-size:18px;color:#5c5f6a}
        @media (prefers-color-scheme:dark){
          .card{background:#26272b;color:#eceef2}.url{color:#a7abb6}
          button{background:#3a3c42;color:#eceef2}.ico{background:#2e3a5c;color:#b5c7ff}button.x{color:#a7abb6}
        }
      </style>
      <div class="card" role="dialog" aria-live="polite">
        <div class="row">
          <div class="ico">⛔</div>
          <div style="flex:1;min-width:0">
            <div><span class="what"></span><span class="count"></span></div>
            <div class="url"></div>
          </div>
          <button class="x" title="Dismiss" aria-label="Dismiss">✕</button>
        </div>
        <div class="btns">
          <button class="allow">Always allow here</button>
          <button class="web">Open in browser</button>
          <button class="open primary">Open app</button>
        </div>
      </div>`;
    root.querySelector('.x').onclick = hide;
    root.querySelector('.open').onclick = () => { const u = current && current.url; hide(); if (u) port1.postMessage({ type: 'open', url: u }); };
    root.querySelector('.web').onclick = () => { const u = current && current.fallback; hide(); if (u) port1.postMessage({ type: 'go', url: u }); };
    root.querySelector('.allow').onclick = async () => {
      const u = current && current.url; hide();
      const { allowSites = [] } = await chrome.storage.local.get('allowSites');
      if (!allowSites.includes(topHost)) await chrome.storage.local.set({ allowSites: [...allowSites, topHost] });
      if (u) port1.postMessage({ type: 'open', url: u });
    };
    (document.body || document.documentElement).appendChild(host);
  }
})();
