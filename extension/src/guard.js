// Runs in the page's MAIN world at document_start, before any page script.
// Intercepts every way a page can navigate to a non-web URL scheme
// (intent:, market:, fb:, snssdk1128:, zoomus: ...) which is how sites
// "suddenly" launch native apps.
(() => {
  'use strict';
  const KEY = Symbol.for('stop-deep-linking.guard');
  if (window[KEY]) return;
  Object.defineProperty(window, KEY, { value: true });

  // ---- pristine references (page scripts cannot tamper with these) ----
  const W = window;
  const URL_ = W.URL;
  const origOpen = W.open;
  const addEL = EventTarget.prototype.addEventListener;
  const setAttr = Element.prototype.setAttribute;
  const getAttr = Element.prototype.getAttribute;
  const closest = Element.prototype.closest;
  const iframeSrc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');
  const frameSrc = Object.getOwnPropertyDescriptor(HTMLFrameElement.prototype, 'src');
  const formSubmit = HTMLFormElement.prototype.submit;
  const formRequestSubmit = HTMLFormElement.prototype.requestSubmit;
  const ua = navigator.userActivation;

  // Schemes that stay inside the browser.
  const WEB = new Set([
    'http:', 'https:', 'about:', 'data:', 'blob:', 'javascript:', 'file:', 'ftp:',
    'ws:', 'wss:', 'filesystem:', 'view-source:', 'chrome:', 'chrome-extension:',
    'chrome-untrusted:', 'edge:', 'extension:', 'vivaldi:', 'brave:', 'opera:',
    'devtools:', 'moz-extension:', 'kiwi:', 'yandex:', 'browser:',
  ]);

  // Until the isolated-world bridge delivers settings, block everything (fail closed).
  let cfg = { enabled: true, gestureSchemes: ['mailto:', 'tel:', 'sms:'], appLinks: true, ready: false };
  let port = null;
  const outbox = [];
  let bypassUrl = null;
  let lastEarly = null; // last attempt blocked before settings arrived

  const send = (msg) => (port ? port.postMessage(msg) : outbox.push(msg));

  function appUrl(raw) {
    if (raw == null) return null;
    let u;
    try { u = new URL_(String(raw), document.baseURI); } catch { return null; }
    return WEB.has(u.protocol) ? null : u;
  }

  const hasGesture = (trusted) => trusted === true || !!(ua && ua.isActive);

  // Returns true when the navigation must be stopped.
  function guard(raw, vector, trustedGesture) {
    const u = appUrl(raw);
    if (!u) return false;
    const href = u.href;
    if (bypassUrl && bypassUrl === href) { bypassUrl = null; return false; }
    if (!cfg.enabled) return false;
    const gesture = hasGesture(trustedGesture);
    if (gesture && cfg.gestureSchemes.includes(u.protocol)) return false;
    if (!cfg.ready) lastEarly = href;
    send({ type: 'blocked', url: href, vector, gesture, page: location.href });
    return true;
  }

  // ---- 0. https App Links ----
  // Android hands an https link (youtube.com, play.google.com ...) to an installed app when
  // the navigation chain was started by a tap in the page; script redirects and server
  // redirects in the 15 s after that tap inherit it. So every top-level navigation to
  // another site is cancelled here and handed to the extension, which asks (known app
  // sites) or loads it from the browser side, where no app can open.
  const isTop = W === W.top;
  const REDIRECTORS = [
    // [host regex, path regex, param]: unwrap click-trackers so the final URL is loaded directly
    [/(^|\.)google\.[a-z.]+$/, /^\/url$/, ['q', 'url']],
    [/(^|\.)facebook\.com$/, /^\/l\.php$/, ['u']],
    [/(^|\.)youtube\.com$/, /^\/redirect$/, ['q']],
    [/(^|\.)reddit\.com$/, /^\/out/, ['url']],
    [/(^|\.)linkedin\.com$/, /^\/redir\/redirect/, ['url']],
    [/(^|\.)duckduckgo\.com$/, /^\/l\/?$/, ['uddg']],
    [/(^|\.)bing\.com$/, /^\/ck\/a$/, []],
  ];
  function unwrap(u) {
    // Bing: /ck/a?...&u=a1<base64url of target>
    if (/(^|\.)bing\.com$/.test(u.hostname) && u.pathname === '/ck/a') {
      const v = u.searchParams.get('u');
      if (v && v.startsWith('a1')) {
        try {
          const t = atob(v.slice(2).replace(/-/g, '+').replace(/_/g, '/'));
          if (/^https?:\/\//i.test(t)) return t;
        } catch {}
      }
    }
    for (const [h, p, params] of REDIRECTORS) {
      if (!h.test(u.hostname) || !p.test(u.pathname)) continue;
      for (const k of params) {
        const v = u.searchParams.get(k);
        if (v && /^https?:\/\//i.test(v)) return v;
      }
    }
    return u.href;
  }
  function routeInBrowser(raw, newTab, vector, gesture) {
    if (!cfg.enabled || !cfg.appLinks) return false;
    let u;
    try { u = new URL_(String(raw), document.baseURI); } catch { return false; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    if (bypassUrl === u.href) { bypassUrl = null; return false; }
    const url = unwrap(u);
    // Same-origin navigations are left alone (single-page apps intercept those, and the
    // browser keeps same-host links in the tab). If one redirects to another site, the
    // extension's redirect rules catch that hop.
    if (new URL_(url).origin === location.origin) return false;
    send({ type: 'route', url, newTab, vector, gesture: !!gesture });
    if (!port) {
      // An inline script can navigate before the bridge has connected. Hold the
      // navigation; if the extension never answers (disabled mid-load), let it go.
      setTimeout(() => {
        if (port) return;
        bypassUrl = new URL_(url).href;
        if (newTab) origOpen.call(W, url, '_blank'); else location.href = url;
      }, 3000);
    }
    return true;
  }

  // ---- 1. Navigation API: location.href/assign/replace, link clicks, forms, meta refresh ----
  if (W.navigation) {
    addEL.call(W.navigation, 'navigate', (e) => {
      if (!e.cancelable) return;
      if (guard(e.destination.url, 'navigate:' + e.navigationType)) { e.preventDefault(); return; }
      // top-level, cross-document GET navigation, with or without a tap: a script redirect
      // without a tap still opens an app if the page itself was reached by a tap.
      if (isTop && !e.destination.sameDocument && !e.formData && !e.downloadRequest &&
          (e.navigationType === 'push' || e.navigationType === 'replace') &&
          routeInBrowser(e.destination.url, false, 'navigate', e.userInitiated || hasGesture())) {
        e.preventDefault();
      }
    });
  }

  // ---- 2. Clicks on <a>/<area> (covers target=_blank and browsers without Navigation API) ----
  const onClick = (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const a = closest.call(t, 'a[href],area[href]');
    if (a && guard(a.href, 'link-click', e.isTrusted)) {
      e.preventDefault();
    } else if (a && e.isTrusted && e.type === 'click' && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey &&
        !a.hasAttribute('download') && /^_blank$/i.test(a.target || '') && routeInBrowser(a.href, true, 'link-new-tab', true)) {
      // target=_blank opens in a new tab, which the navigate event above never sees
      e.preventDefault();
    }
  };
  addEL.call(W, 'click', onClick, true);
  addEL.call(W, 'auxclick', onClick, true);

  // ---- 3. window.open ----
  const wrappedOpen = function open(url, ...rest) {
    if (guard(url, 'window.open')) return null;
    return origOpen.call(this, url, ...rest);
  };
  Object.defineProperty(wrappedOpen, 'toString', { value: () => 'function open() { [native code] }' });
  W.open = wrappedOpen;

  // ---- 4. Hidden iframes pointing at app schemes ----
  const patchSrc = (proto, desc) => {
    if (!desc || !desc.set) return;
    Object.defineProperty(proto, 'src', {
      ...desc,
      set(v) { if (guard(v, 'iframe.src')) return; desc.set.call(this, v); },
    });
  };
  patchSrc(HTMLIFrameElement.prototype, iframeSrc);
  patchSrc(HTMLFrameElement.prototype, frameSrc);

  Element.prototype.setAttribute = function setAttribute(name, value) {
    if ((this instanceof HTMLIFrameElement || this instanceof HTMLFrameElement) &&
        String(name).toLowerCase() === 'src' && guard(value, 'iframe.setAttribute')) return;
    return setAttr.call(this, name, value);
  };

  const scrubFrame = (el, vector = 'iframe-inserted') => {
    const src = getAttr.call(el, 'src');
    if (src && guard(src, vector)) setAttr.call(el, 'src', 'about:blank');
  };
  const qsa = Element.prototype.querySelectorAll;
  const fragQsa = DocumentFragment.prototype.querySelectorAll;
  // Scrub a node (and its subtree) *before* it is inserted, because frame
  // navigation starts synchronously on insertion.
  const scrubTree = (n) => {
    if (!n || typeof n !== 'object') return;
    if (n.nodeType === 1) {
      if (n.tagName === 'IFRAME' || n.tagName === 'FRAME') scrubFrame(n);
      qsa.call(n, 'iframe[src],frame[src]').forEach((f) => scrubFrame(f));
    } else if (n.nodeType === 11) {
      fragQsa.call(n, 'iframe[src],frame[src]').forEach((f) => scrubFrame(f));
    }
  };
  const wrapInsert = (proto, names) => {
    for (const name of names) {
      const orig = proto[name];
      if (typeof orig !== 'function') continue;
      proto[name] = { [name](...args) { for (const a of args) scrubTree(a); return orig.apply(this, args); } }[name];
    }
  };
  wrapInsert(Node.prototype, ['appendChild', 'insertBefore', 'replaceChild']);
  wrapInsert(Element.prototype, ['append', 'prepend', 'before', 'after', 'replaceWith', 'insertAdjacentElement', 'replaceChildren']);
  wrapInsert(DocumentFragment.prototype, ['append', 'prepend', 'replaceChildren']);
  wrapInsert(Document.prototype, ['append', 'prepend', 'replaceChildren']);

  // HTML strings (innerHTML, insertAdjacentHTML, document.write ...): parse into an
  // inert <template>, scrub, re-serialise.
  const tplInner = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  const FRAME_RE = /<\s*i?frame[\s\S]*?src/i;
  const cleanHtml = (html) => {
    if (typeof html !== 'string' || !FRAME_RE.test(html)) return html;
    const t = document.createElement('template');
    tplInner.set.call(t, html);
    let dirty = false;
    fragQsa.call(t.content, 'iframe[src],frame[src]').forEach((f) => {
      if (guard(getAttr.call(f, 'src'), 'iframe-html')) { setAttr.call(f, 'src', 'about:blank'); dirty = true; }
    });
    return dirty ? tplInner.get.call(t) : html;
  };
  const wrapSetter = (proto, prop) => {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.set) return;
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, cleanHtml(v)); } });
  };
  wrapSetter(Element.prototype, 'innerHTML');
  wrapSetter(Element.prototype, 'outerHTML');
  wrapSetter(ShadowRoot.prototype, 'innerHTML');
  const wrapHtmlArg = (proto, name, idx) => {
    const orig = proto[name];
    if (typeof orig !== 'function') return;
    proto[name] = { [name](...a) { a[idx] = cleanHtml(a[idx]); return orig.apply(this, a); } }[name];
  };
  wrapHtmlArg(Element.prototype, 'insertAdjacentHTML', 1);
  wrapHtmlArg(Element.prototype, 'setHTMLUnsafe', 0);
  wrapHtmlArg(ShadowRoot.prototype, 'setHTMLUnsafe', 0);
  for (const name of ['write', 'writeln']) {
    const orig = Document.prototype[name];
    Document.prototype[name] = { [name](...a) { return orig.apply(this, a.map(cleanHtml)); } }[name];
  }

  // Static <iframe src="app://"> in server HTML is stopped by the CSP frame-src the
  // extension appends to responses; surface those blocks too.
  addEL.call(document, 'securitypolicyviolation', (e) => {
    if (e.effectiveDirective === 'frame-src' && appUrl(e.blockedURI)) guard(e.blockedURI, 'iframe-csp');
  });

  // Last line of defence (e.g. browsers without the CSP rule): neutralise in a microtask.
  new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'attributes') { scrubFrame(r.target); continue; }
      for (const n of r.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.tagName === 'IFRAME' || n.tagName === 'FRAME') scrubFrame(n);
        else if (n.querySelectorAll) qsa.call(n, 'iframe[src],frame[src]').forEach((f) => scrubFrame(f));
      }
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });

  // ---- 5. form.submit() to app scheme (target=_blank bypasses the navigate event) ----
  HTMLFormElement.prototype.submit = function submit() {
    if (guard(this.action, 'form.submit')) return;
    return formSubmit.call(this);
  };
  if (formRequestSubmit) {
    HTMLFormElement.prototype.requestSubmit = function requestSubmit(...a) {
      if (guard(this.action, 'form.requestSubmit')) return;
      return formRequestSubmit.apply(this, a);
    };
  }
  addEL.call(W, 'submit', (e) => {
    const f = e.target;
    // (a submit button's .formAction reads as the page URL when it has no formaction attribute)
    const action = (e.submitter && e.submitter.hasAttribute('formaction') && e.submitter.formAction) || (f && f.action);
    if (guard(action, 'form-submit', e.isTrusted)) e.preventDefault();
  }, true);

  // ---- secure channel with the isolated-world bridge ----
  // The bridge posts a MessagePort before any page script can run; we take it
  // with the first window 'message' listener and hide it from the page.
  const onPort = (e) => {
    if (port || e.source !== W || !e.data || e.data.__sdlPort !== true || !e.ports[0]) return;
    e.stopImmediatePropagation();
    W.removeEventListener('message', onPort, true);
    port = e.ports[0];
    port.onmessage = (m) => {
      const d = m.data || {};
      if (d.type === 'config') {
        const wasReady = cfg.ready;
        cfg = { enabled: !!d.enabled, gestureSchemes: d.gestureSchemes || [], appLinks: !!d.appLinks, ready: true };
        // A redirect fired before we knew this site is allow-listed: replay it.
        if (!wasReady && !cfg.enabled && lastEarly) { const u = lastEarly; lastEarly = null; location.href = u; }
      } else if (d.type === 'open' && typeof d.url === 'string' && (appUrl(d.url) || /^https?:/i.test(d.url))) {
        // user pressed "Open app" (its tap is still the page's user activation)
        bypassUrl = new URL_(d.url).href;
        location.href = d.url;
      } else if (d.type === 'proceed' && typeof d.url === 'string') {
        // remembered "open in app" for this site: navigate as the page wanted to
        bypassUrl = new URL_(d.url, document.baseURI).href;
        if (d.newTab) origOpen.call(W, d.url, '_blank'); else location.href = d.url;
      } else if (d.type === 'route-failed' && typeof d.url === 'string') {
        bypassUrl = new URL_(d.url, document.baseURI).href; // extension unavailable: navigate normally
        if (d.newTab) origOpen.call(W, d.url, '_blank'); else location.href = d.url;
      }
    };
    while (outbox.length) port.postMessage(outbox.shift());
  };
  addEL.call(W, 'message', onPort, true);
})();
