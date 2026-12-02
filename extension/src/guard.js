// Runs in the page's MAIN world at document_start, before any page script (after
// common.js, which it takes off the global object).
//
// Catches every way a page can make Android leave the browser:
//   * custom schemes (intent:, market:, fb:, ...) via location, links, forms, window.open,
//     meta refresh, iframes, popups and about:blank frames the page drives itself;
//   * top-level navigations to https sites whose app opens their links (App Links).
// Navigations that can't open an app are left alone (decided synchronously from what the
// extension already knows). Unknown sites are held for the moment the extension needs to
// look them up, then re-issued unchanged.
(() => {
  'use strict';
  const KEY = Symbol.for('stop-deep-linking.guard');
  const MAIN = window;
  const SDL = globalThis.SDL;
  try { delete globalThis.SDL; } catch {}
  if (MAIN[KEY] || !SDL) return;

  // ---- pristine references (page scripts cannot tamper with these) ----
  const URL_ = URL;
  const Map_ = Map;
  const setTimeout_ = setTimeout;
  const addEL = EventTarget.prototype.addEventListener;
  const createElement = Document.prototype.createElement;
  const anchorClick = HTMLElement.prototype.click;
  const formSubmit = HTMLFormElement.prototype.submit;
  const defineProp = Object.defineProperty;
  const getDesc = Object.getOwnPropertyDescriptor;

  // Schemes that stay inside the browser.
  const WEB = new Set([
    'http:', 'https:', 'about:', 'data:', 'blob:', 'javascript:', 'file:', 'ftp:',
    'ws:', 'wss:', 'filesystem:', 'view-source:', 'chrome:', 'chrome-extension:',
    'chrome-untrusted:', 'edge:', 'extension:', 'vivaldi:', 'brave:', 'opera:',
    'devtools:', 'moz-extension:', 'kiwi:', 'yandex:', 'browser:',
  ]);

  // Until the bridge delivers settings, hold everything (fail closed).
  let cfg = {
    ready: false, enabled: true, appLinks: true, gestureSchemes: ['mailto:', 'tel:', 'sms:'],
    allowSchemes: [], neverAsk: [], appHostsManual: [], notInstalled: {}, appChoices: {}, routeAll: false,
  };
  const cache = new Map_(); // host -> assetlinks result, pushed by the bridge
  let port = null;
  const outbox = [];
  const send = (msg) => (port ? port.postMessage(msg) : outbox.push(msg));

  // ---- bypass: navigations the extension re-issues itself ----
  const bypass = new Map_(); // href -> expiry
  const allowOnce = (href) => bypass.set(href, Date.now() + 4000);
  function bypassed(href) {
    const t = bypass.get(href);
    if (t === undefined) return false;
    bypass.delete(href);
    return t > Date.now();
  }

  // ---- held navigations, by id ----
  const pending = new Map_();
  let nextId = 1;
  function hold(W, url, how) {
    const id = nextId++;
    pending.set(id, { W, url, how });
    setTimeout_(() => pending.delete(id), 60000);
    return id;
  }

  const abs = (raw, W) => { try { return new URL_(String(raw), W.document.baseURI); } catch { return null; } };
  const appUrl = (raw, W) => { const u = raw == null ? null : abs(raw, W); return u && !WEB.has(u.protocol) ? u : null; };
  const gestureIn = (W, trusted) => trusted === true || !!(W.navigator.userActivation && W.navigator.userActivation.isActive);
  const isPopupRealm = (W) => W !== MAIN && W.top === W;

  // ================= custom schemes =================
  // Returns true when the navigation must be stopped.
  function guardScheme(W, raw, vector, trusted) {
    const u = appUrl(raw, W);
    if (!u) return false;
    const href = u.href;
    if (bypassed(href)) return false;
    if (!cfg.enabled) return false;
    const gesture = gestureIn(W, trusted);
    if (gesture && cfg.gestureSchemes.includes(u.protocol)) return false;
    if (cfg.ready && cfg.allowSchemes.includes(SDL.schemeKey(href))) return false; // remembered "open"
    const id = hold(W, href, { kind: 'scheme' });
    send({ type: 'blocked', id, url: href, vector, gesture, page: MAIN.location.href, popup: isPopupRealm(W), early: !cfg.ready });
    return true;
  }

  // ================= https App Links =================
  // Android hands an https link to an installed app when a tap in the page started the
  // navigation chain (script and server redirects within 15 s inherit it). Each top-level
  // navigation to another site is checked here before it starts.
  const lookup = (h) => cache.get(h);
  function verdict(href) {
    if (cfg.routeAll) return { verdict: 'unknown' };
    return SDL.verdictFor(href, cfg, lookup);
  }

  // Returns true when the navigation was taken over.
  function routeWeb(W, raw, how, vector, gesture) {
    if (!cfg.enabled || !cfg.appLinks) return false;
    const u = abs(raw, W);
    if (!u || (u.protocol !== 'https:' && u.protocol !== 'http:')) return false;
    if (bypassed(u.href)) return false;
    // Same-origin navigations are left alone: the browser keeps them in the tab, and a
    // redirect from there to another site is caught as a redirect hop.
    if (!how.top && !how.newTab && u.origin === W.location.origin) return false;
    const v = cfg.ready ? verdict(u.href) : { verdict: 'unknown' };
    if (v.verdict === 'web') return false;
    const id = hold(W, u.href, how);
    send({
      type: 'route', id, url: u.href, newTab: !!how.newTab, top: !!how.top, vector, gesture: !!gesture,
      verdict: v.verdict, domain: v.domain, packages: v.packages, manual: !!v.manual, popup: isPopupRealm(W),
    });
    if (!port) {
      // An inline script can navigate before the bridge connects. If the extension never
      // answers (disabled mid-load), let the navigation go.
      setTimeout_(() => { if (!port && pending.has(id)) reissue(id); }, 3000);
    }
    return true;
  }

  // Re-issue a held navigation exactly as the page meant it.
  function reissue(id) {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    const { W, url, how } = p;
    allowOnce(url);
    try {
      if (how.kind === 'open') {
        realmOf(W).open.call(W, url, how.target || '_blank', how.features || '');
      } else if (how.kind === 'anchor') {
        // a detached clone: same target/rel/referrer policy, and the page's own click
        // handlers don't run twice
        const a = createElement.call(W.document, 'a');
        a.href = url;
        if (how.target) a.target = how.target;
        if (how.rel) a.rel = how.rel;
        if (how.rp) a.referrerPolicy = how.rp;
        anchorClick.call(a);
      } else if (how.kind === 'form' && how.form) {
        formSubmit.call(how.form);
      } else if (how.kind === 'scheme') {
        W.location.href = url;
      } else if (how.navType === 'replace') {
        W.location.replace(url);
      } else {
        W.location.assign(url);
      }
    } catch {}
  }

  // Navigate a held navigation's window somewhere else (the app, or ask.html for popups).
  function navigateHeld(id, url) {
    const p = pending.get(id);
    const W = p ? p.W : MAIN;
    if (p) pending.delete(id);
    allowOnce(new URL_(url, W.document.baseURI).href);
    try { if (p && isPopupRealm(W)) W.location.replace(url); else W.location.href = url; } catch {}
  }

  // ================= per-realm hooks =================
  // Installed on this window, and synchronously on every same-origin window the page
  // creates (about:blank popups and frames), which no content script reaches in time.
  const realms = new WeakMap();
  const realmOf = (W) => realms.get(W) || { open: W.open };

  function protect(W) {
    try {
      if (!W || W[KEY]) return;
      void W.document; // throws for cross-origin windows
    } catch { return; }
    defineProp(W, KEY, { value: true });
    const R = { open: W.open };
    realms.set(W, R);
    const isTop = () => W === W.top;
    const doc = () => W.document;

    // remember the last tapped link, to re-issue it with the same attributes
    let lastAnchor = null;

    // ---- 1. Navigation API: location.*, link clicks, forms, meta refresh ----
    if (W.navigation) {
      addEL.call(W.navigation, 'navigate', (e) => {
        if (!e.cancelable) return;
        const dest = e.destination.url;
        if (guardScheme(W, dest, 'navigate:' + e.navigationType)) { e.preventDefault(); return; }
        if (!isTop() || e.destination.sameDocument || e.formData || e.downloadRequest) return;
        if (e.navigationType !== 'push' && e.navigationType !== 'replace') return;
        const a = lastAnchor && lastAnchor.href === dest && Date.now() - lastAnchor.time < 1500 ? lastAnchor : null;
        const how = a ? { kind: 'anchor', target: '', rel: a.rel, rp: a.rp } : { kind: 'nav', navType: e.navigationType };
        if (routeWeb(W, dest, how, a ? 'link' : 'navigate', e.userInitiated || gestureIn(W))) e.preventDefault();
      });
    }

    // ---- 2. clicks on <a>/<area>: new tabs, and frames navigating the top page ----
    const closest = Element.prototype.closest;
    const onClick = (e) => {
      const t = e.target;
      if (!(t instanceof W.Element)) return;
      const a = closest.call(t, 'a[href],area[href]');
      if (!a) return;
      if (guardScheme(W, a.href, 'link-click', e.isTrusted)) { e.preventDefault(); return; }
      if (e.type !== 'click' || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || a.hasAttribute('download')) return;
      const target = (a.getAttribute('target') || '').trim().toLowerCase();
      const rel = a.getAttribute('rel') || '';
      const rp = a.getAttribute('referrerpolicy') || '';
      lastAnchor = { href: a.href, rel, rp, time: Date.now() };
      // a new tab: the navigate event above never sees it
      const newTab = target === '_blank' || (target && !/^_(self|top|parent)$/.test(target) && !namedFrameExists(W, target));
      // a frame navigating the whole page: the top page's navigate event doesn't fire for a
      // cross-origin initiator
      const top = !isTop() && (target === '_top' || (target === '_parent' && W.parent === W.top));
      if (!newTab && !top) return;
      if (routeWeb(W, a.href, { kind: 'anchor', target: target || '_blank', rel, rp, newTab, top }, newTab ? 'link-new-tab' : 'frame-link-top', e.isTrusted)) {
        e.preventDefault();
      }
    };
    addEL.call(W, 'click', onClick, true);
    addEL.call(W, 'auxclick', onClick, true);

    // ---- 3. window.open ----
    const origOpen = W.open;
    const wrappedOpen = function open(url, target, features) {
      if (guardScheme(W, url, 'window.open')) return null;
      const t = String(target || '_blank').toLowerCase();
      if (url != null && url !== '' && (t === '_blank' || !/^_(self|top|parent)$/.test(t)) &&
          routeWeb(W, url, { kind: 'open', target: target || '_blank', features: features || '', newTab: true }, 'window.open', gestureIn(W))) {
        return null;
      }
      const w = origOpen.apply(this, arguments);
      protect(w); // open('') and then w.location = 'intent:...'
      return w;
    };
    defineProp(wrappedOpen, 'toString', { value: () => 'function open() { [native code] }' });
    W.open = wrappedOpen;

    // ---- 4. frames pointing at app schemes ----
    const setAttr = W.Element.prototype.setAttribute;
    const getAttr = W.Element.prototype.getAttribute;
    const IFrame = W.HTMLIFrameElement, Frame = W.HTMLFrameElement;
    const patchSrc = (proto) => {
      const desc = getDesc(proto, 'src');
      if (!desc || !desc.set) return;
      defineProp(proto, 'src', { ...desc, set(v) { if (guardScheme(W, v, 'iframe.src')) return; desc.set.call(this, v); } });
    };
    patchSrc(IFrame.prototype);
    if (Frame) patchSrc(Frame.prototype);
    // same-origin frames get these hooks the moment the page can reach them
    for (const prop of ['contentWindow', 'contentDocument']) {
      const desc = getDesc(IFrame.prototype, prop);
      if (!desc || !desc.get) continue;
      defineProp(IFrame.prototype, prop, {
        ...desc,
        get() {
          const v = desc.get.call(this);
          if (v) protect(prop === 'contentWindow' ? v : v.defaultView);
          return v;
        },
      });
    }

    W.Element.prototype.setAttribute = function setAttribute(name, value) {
      if ((this instanceof IFrame || (Frame && this instanceof Frame)) &&
          String(name).toLowerCase() === 'src' && guardScheme(W, value, 'iframe.setAttribute')) return;
      return setAttr.call(this, name, value);
    };

    const scrubFrame = (el, vector = 'iframe-inserted') => {
      const src = getAttr.call(el, 'src');
      if (src && guardScheme(W, src, vector)) setAttr.call(el, 'src', 'about:blank');
    };
    const qsa = W.Element.prototype.querySelectorAll;
    const fragQsa = W.DocumentFragment.prototype.querySelectorAll;
    const frames = [];
    // Scrub a node (and its subtree) *before* it is inserted: frame navigation starts
    // synchronously on insertion.
    const scrubTree = (n) => {
      if (!n || typeof n !== 'object') return;
      if (n.nodeType === 1) {
        if (n.tagName === 'IFRAME' || n.tagName === 'FRAME') { scrubFrame(n); frames.push(n); }
        qsa.call(n, 'iframe,frame').forEach((f) => { scrubFrame(f); frames.push(f); });
      } else if (n.nodeType === 11) {
        fragQsa.call(n, 'iframe,frame').forEach((f) => { scrubFrame(f); frames.push(f); });
      }
    };
    // ... and protect the about:blank frames right after (their window exists now)
    const protectFrames = () => {
      while (frames.length) {
        const f = frames.pop();
        try { if (f.isConnected) protect(f.contentWindow); } catch {}
      }
    };
    const wrapInsert = (proto, names) => {
      if (!proto) return;
      for (const name of names) {
        const orig = proto[name];
        if (typeof orig !== 'function') continue;
        proto[name] = { [name](...args) {
          for (const a of args) scrubTree(a);
          try { return orig.apply(this, args); } finally { protectFrames(); }
        } }[name];
      }
    };
    wrapInsert(W.Node.prototype, ['appendChild', 'insertBefore', 'replaceChild']);
    wrapInsert(W.Element.prototype, ['append', 'prepend', 'before', 'after', 'replaceWith', 'insertAdjacentElement', 'replaceChildren']);
    wrapInsert(W.DocumentFragment.prototype, ['append', 'prepend', 'replaceChildren']);
    wrapInsert(W.Document.prototype, ['append', 'prepend', 'replaceChildren']);

    // HTML strings (innerHTML, insertAdjacentHTML, document.write ...): parse into an
    // inert <template>, scrub, re-serialise.
    const innerDesc = getDesc(W.Element.prototype, 'innerHTML');
    const FRAME_RE = /<\s*i?frame[\s\S]*?src/i;
    const cleanHtml = (html) => {
      if (typeof html !== 'string' || !FRAME_RE.test(html)) return html;
      const t = createElement.call(doc(), 'template');
      innerDesc.set.call(t, html);
      let dirty = false;
      fragQsa.call(t.content, 'iframe[src],frame[src]').forEach((f) => {
        if (guardScheme(W, getAttr.call(f, 'src'), 'iframe-html')) { setAttr.call(f, 'src', 'about:blank'); dirty = true; }
      });
      return dirty ? innerDesc.get.call(t) : html;
    };
    const wrapSetter = (proto, prop) => {
      const d = proto && getDesc(proto, prop);
      if (!d || !d.set) return;
      defineProp(proto, prop, { ...d, set(v) { d.set.call(this, cleanHtml(v)); } });
    };
    wrapSetter(W.Element.prototype, 'innerHTML');
    wrapSetter(W.Element.prototype, 'outerHTML');
    wrapSetter(W.ShadowRoot && W.ShadowRoot.prototype, 'innerHTML');
    const wrapHtmlArg = (proto, name, idx) => {
      const orig = proto && proto[name];
      if (typeof orig !== 'function') return;
      proto[name] = { [name](...a) { a[idx] = cleanHtml(a[idx]); return orig.apply(this, a); } }[name];
    };
    wrapHtmlArg(W.Element.prototype, 'insertAdjacentHTML', 1);
    wrapHtmlArg(W.Element.prototype, 'setHTMLUnsafe', 0);
    wrapHtmlArg(W.ShadowRoot && W.ShadowRoot.prototype, 'setHTMLUnsafe', 0);
    for (const name of ['write', 'writeln']) {
      const orig = W.Document.prototype[name];
      W.Document.prototype[name] = { [name](...a) { return orig.apply(this, a.map(cleanHtml)); } }[name];
    }

    // Static <iframe src="app://"> in server HTML is stopped by the CSP frame-src the
    // extension adds to responses; surface those blocks too.
    addEL.call(doc(), 'securitypolicyviolation', (e) => {
      if (e.effectiveDirective === 'frame-src' && appUrl(e.blockedURI, W)) guardScheme(W, e.blockedURI, 'iframe-csp');
    });

    // Last line of defence: neutralise in a microtask.
    new W.MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'attributes') { scrubFrame(r.target); continue; }
        for (const n of r.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.tagName === 'IFRAME' || n.tagName === 'FRAME') scrubFrame(n);
          else if (n.querySelectorAll) qsa.call(n, 'iframe[src],frame[src]').forEach((f) => scrubFrame(f));
        }
      }
    }).observe(doc(), { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] });

    // ---- 5. forms: app schemes, and forms in frames / new tabs going to an app site ----
    const proto = W.HTMLFormElement.prototype;
    const submit = proto.submit, requestSubmit = proto.requestSubmit;
    const formTarget = (f, submitter) => ((submitter && submitter.getAttribute && submitter.getAttribute('formtarget')) || f.getAttribute('target') || '').trim().toLowerCase();
    const routeForm = (f, submitter, vector, gesture) => {
      const method = ((submitter && submitter.getAttribute && submitter.getAttribute('formmethod')) || f.method || 'get').toLowerCase();
      if (method !== 'get') return false; // POST to a site stays in the browser (direct form submit)
      const t = formTarget(f, submitter);
      const newTab = t === '_blank';
      const top = !isTop() && (t === '_top' || (t === '_parent' && W.parent === W.top));
      if (!newTab && !top) return false;
      const action = (submitter && submitter.hasAttribute && submitter.hasAttribute('formaction') && submitter.formAction) || f.action;
      const u = abs(action, W);
      if (!u) return false;
      const qs = new W.URLSearchParams(new W.FormData(f, submitter || undefined)).toString();
      u.search = qs;
      return routeWeb(W, u.href, { kind: 'open', target: newTab ? '_blank' : '_top', features: '', newTab, top }, vector, gesture);
    };
    proto.submit = function submit_() {
      if (guardScheme(W, this.action, 'form.submit')) return;
      if (routeForm(this, null, 'form.submit', gestureIn(W))) return;
      return submit.call(this);
    };
    if (requestSubmit) {
      proto.requestSubmit = function requestSubmit_(...a) {
        if (guardScheme(W, this.action, 'form.requestSubmit')) return;
        return requestSubmit.apply(this, a);
      };
    }
    addEL.call(W, 'submit', (e) => {
      const f = e.target;
      // (a submit button's .formAction reads as the page URL when it has no formaction attribute)
      const action = (e.submitter && e.submitter.hasAttribute('formaction') && e.submitter.formAction) || (f && f.action);
      if (guardScheme(W, action, 'form-submit', e.isTrusted)) { e.preventDefault(); return; }
      if (f && !e.defaultPrevented && routeForm(f, e.submitter, 'form-submit', e.isTrusted)) e.preventDefault();
    }, true);
  }

  function namedFrameExists(W, name) {
    try {
      for (let w = W; ; w = w.parent) {
        for (let i = 0; i < w.frames.length; i++) { try { if (w.frames[i].name === name) return true; } catch {} }
        if (w === w.top) break;
      }
    } catch {}
    return false;
  }

  protect(MAIN);

  // ================= channel with the isolated-world bridge =================
  // The bridge posts a MessagePort before any page script can run; the guard takes it with
  // the first window 'message' listener and hides it from the page.
  function onConfig(d) {
    const wasReady = cfg.ready;
    cfg = {
      ready: true, enabled: !!d.enabled, appLinks: !!d.appLinks, gestureSchemes: d.gestureSchemes || [],
      allowSchemes: d.allowSchemes || [], neverAsk: d.neverAsk || [], appHostsManual: d.appHostsManual || [],
      notInstalled: d.notInstalled || {}, appChoices: d.appChoices || {}, routeAll: !!d.routeAll,
    };
    if (d.cache) { cache.clear(); for (const h in d.cache) cache.set(h, d.cache[h]); }
    return wasReady;
  }
  const onPort = (e) => {
    if (port || e.source !== MAIN || !e.data || e.data.__sdlPort !== true || !e.ports[0]) return;
    e.stopImmediatePropagation();
    MAIN.removeEventListener('message', onPort, true);
    port = e.ports[0];
    port.onmessage = (m) => {
      const d = m.data || {};
      switch (d.type) {
        case 'config': onConfig(d); break;
        case 'cache':
          for (const h in d.set || {}) cache.set(h, d.set[h]);
          for (const h of d.del || []) cache.delete(h);
          break;
        case 'proceed': reissue(d.id); break;          // no app here / remembered "open": go on as the page meant
        case 'drop': pending.delete(d.id); break;       // handled by the extension (stayed, cancelled)
        case 'open':                                    // "Open": its tap is still the page's user activation
          if (typeof d.url === 'string') navigateHeld(d.id, d.url);
          break;
      }
    };
    while (outbox.length) port.postMessage(outbox.shift());
  };
  addEL.call(MAIN, 'message', onPort, true);
})();
