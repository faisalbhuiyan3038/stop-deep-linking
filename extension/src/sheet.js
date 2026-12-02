// The "Open in app?" bottom sheet, styled like Android's own dialogs. Used inside web pages
// (closed shadow root, isolated from the page's CSS) and by the extension's ask.html.
//
//   SDLSheet.ask({ kind, title, strong, subtitle, url, icon, letter, openLabel, stayLabel, rememberLabel })
//     -> Promise<{ act: 'open' | 'stay' | 'dismiss', remember: boolean }>
//   SDLSheet.notice({ text, actionLabel })  -> Promise<'action' | 'timeout' | 'dismiss'>
//   SDLSheet.bump()   another attempt for the prompt on screen: show "×n"
//   SDLSheet.hide()
var SDLSheet = (() => {
  let host = null, root = null, resolve = null, prevFocus = null, count = 1, timer = null;

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .scrim { position: fixed; inset: 0; background: rgba(0,0,0,.32); opacity: 0; transition: opacity .18s ease-out; }
    .sheet {
      position: fixed; left: 0; right: 0; bottom: 0; margin: 0 auto; max-width: 560px;
      background: var(--bg); color: var(--fg); border-radius: 28px 28px 0 0;
      padding: 8px 24px calc(20px + env(safe-area-inset-bottom, 0px));
      font: 400 15px/1.45 Roboto, "Google Sans", system-ui, -apple-system, "Segoe UI", sans-serif;
      box-shadow: 0 -2px 24px rgba(0,0,0,.18);
      transform: translateY(105%); transition: transform .2s cubic-bezier(.2,0,0,1);
      outline: none; -webkit-tap-highlight-color: transparent;
      --bg: #f7f2fa; --fg: #1d1b20; --muted: #49454f; --line: #cac4d0; --accent: #6750a4; --on-accent: #fff;
      --tonal: #e8def8; --on-tonal: #1d192b; --handle: #79747e;
    }
    @media (prefers-color-scheme: dark) {
      .sheet { --bg: #2b2930; --fg: #e6e0e9; --muted: #cac4d0; --line: #49454f; --accent: #d0bcff; --on-accent: #381e72;
        --tonal: #4a4458; --on-tonal: #e8def8; --handle: #938f99; }
      .scrim { background: rgba(0,0,0,.5); }
    }
    :host([data-open]) .scrim { opacity: 1; }
    :host([data-open]) .sheet { transform: none; }
    @media (prefers-reduced-motion: reduce) { .scrim, .sheet { transition: none; } }
    .handle { width: 32px; height: 4px; border-radius: 2px; background: var(--handle); opacity: .4; margin: 6px auto 14px; }
    .head { display: flex; gap: 16px; align-items: center; }
    .icon { flex: none; width: 48px; height: 48px; border-radius: 12px; overflow: hidden; display: grid; place-items: center;
      background: var(--tonal); color: var(--on-tonal); font: 500 22px/1 Roboto, system-ui, sans-serif; }
    .icon img { width: 32px; height: 32px; }
    .titles { min-width: 0; flex: 1; }
    .title { font: 400 22px/1.27 Roboto, "Google Sans", system-ui, sans-serif; margin: 0; overflow-wrap: anywhere; }
    .title b { font-weight: 500; }
    .count { color: var(--muted); font-size: 14px; }
    .sub { color: var(--muted); font-size: 14px; margin-top: 2px; overflow-wrap: anywhere; }
    .url { margin-top: 14px; color: var(--muted); font: 12px/1.4 ui-monospace, "Roboto Mono", monospace; overflow-wrap: anywhere;
      max-height: 3.2em; overflow: hidden; }
    .remember { display: flex; gap: 12px; align-items: center; margin-top: 14px; color: var(--fg); font-size: 14px; min-height: 40px; cursor: pointer; }
    .remember input { appearance: none; -webkit-appearance: none; flex: none; width: 18px; height: 18px; margin: 0 3px;
      border: 2px solid var(--muted); border-radius: 2px; display: grid; place-items: center; cursor: pointer; }
    .remember input:checked { background: var(--accent); border-color: var(--accent); }
    .remember input:checked::after { content: ""; width: 5px; height: 10px; border: solid var(--on-accent); border-width: 0 2px 2px 0;
      transform: translateY(-1px) rotate(45deg); }
    .btns { display: flex; gap: 8px; justify-content: flex-end; margin-top: 18px; flex-wrap: wrap; }
    button { font: 500 14px/20px Roboto, "Google Sans", system-ui, sans-serif; letter-spacing: .1px; border: 0; border-radius: 20px;
      min-height: 40px; min-width: 48px; padding: 10px 24px; cursor: pointer; background: transparent; color: var(--accent); }
    button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    button.primary { background: var(--accent); color: var(--on-accent); }
    button:active { filter: brightness(.92); }
    [hidden] { display: none !important; }
    /* snackbar (block + notify) */
    .snack { position: fixed; left: 12px; right: 12px; bottom: calc(16px + env(safe-area-inset-bottom, 0px)); margin: 0 auto; max-width: 560px;
      display: flex; align-items: center; gap: 8px; padding: 6px 8px 6px 16px; border-radius: 4px; min-height: 48px;
      background: #322f35; color: #f5eff7; font: 400 14px/20px Roboto, system-ui, sans-serif; box-shadow: 0 3px 12px rgba(0,0,0,.3);
      transform: translateY(150%); transition: transform .2s cubic-bezier(.2,0,0,1); }
    @media (prefers-color-scheme: dark) { .snack { background: #e6e0e9; color: #322f35; } .snack button { color: #6750a4; } }
    :host([data-open]) .snack { transform: none; }
    .snack span { flex: 1; overflow-wrap: anywhere; }
    .snack button { color: #d0bcff; padding: 10px 12px; }
  `;

  function mount() {
    if (host && host.isConnected) return;
    host = document.createElement('stop-deep-linking');
    root = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = CSS;
    root.append(style);
    (document.body || document.documentElement).appendChild(host);
    // keys inside the sheet stay inside it
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); done('dismiss'); }
      else if (e.key === 'Tab') trapTab(e);
    });
  }
  function setHostStyle(on) {
    const st = host.style;
    for (const [k, v] of [['all', 'initial'], ['position', 'fixed'], ['inset', '0'], ['z-index', '2147483647'],
      ['display', on ? 'block' : 'none'], ['pointer-events', 'auto']]) st.setProperty(k, v, 'important');
  }
  function trapTab(e) {
    const f = [...root.querySelectorAll('button:not([hidden]),input:not([hidden])')].filter((x) => !x.closest('[hidden]'));
    if (!f.length) return;
    const i = f.indexOf(root.activeElement);
    const n = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === f.length - 1 ? 0 : i + 1);
    f[n].focus();
    e.preventDefault();
  }

  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const k in attrs) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'hidden') e.hidden = !!attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    e.append(...kids.filter(Boolean));
    return e;
  }

  function done(act) {
    if (!resolve) return;
    const r = resolve;
    resolve = null;
    const remember = !!(root.querySelector('input[data-act=remember]') || {}).checked;
    close();
    r(typeof act === 'string' && !['open', 'stay', 'dismiss'].includes(act) ? act : { act, remember });
  }

  function close() {
    clearTimeout(timer);
    if (!host) return;
    host.removeAttribute('data-open');
    const h = host;
    setTimeout(() => { if (!resolve && h === host) setHostStyle(false); }, 220);
    try { if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true }); } catch {}
    prevFocus = null;
  }

  function open(content, kind) {
    mount();
    // replace a prompt that is still showing (it counts as dismissed)
    if (resolve) { const r = resolve; resolve = null; r(kind === 'notice' ? 'dismiss' : { act: 'dismiss', remember: false }); }
    for (const n of [...root.childNodes]) if (n.nodeName !== 'STYLE') n.remove();
    root.append(...content);
    host.dataset.kind = kind;
    setHostStyle(true);
    prevFocus = document.activeElement;
    void host.offsetHeight; // start the slide-up from the hidden position
    requestAnimationFrame(() => host.setAttribute('data-open', ''));
  }

  function ask(o) {
    count = 1;
    const icon = el('div', { class: 'icon', 'aria-hidden': 'true' });
    if (o.icon) {
      const img = el('img', { alt: '' });
      img.onerror = () => { icon.textContent = o.letter || '↗'; };
      img.src = o.icon;
      icon.append(img);
    } else icon.textContent = o.letter || '↗';
    const title = el('h2', { class: 'title', id: 'sdl-title' });
    if (o.strong) {
      const [a, b] = String(o.title).split('%s');
      title.append(a || '', el('b', { text: o.strong }), b || '');
    } else title.textContent = o.title;
    const countEl = el('span', { class: 'count' });
    const sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sdl-title', tabindex: '-1' },
      el('div', { class: 'handle' }),
      el('div', { class: 'head' }, icon, el('div', { class: 'titles' }, title, countEl,
        o.subtitle ? el('div', { class: 'sub', text: o.subtitle }) : null)),
      o.url ? el('div', { class: 'url', text: o.url.length > 200 ? o.url.slice(0, 200) + '…' : o.url }) : null,
      o.rememberLabel ? el('label', { class: 'remember' }, el('input', { type: 'checkbox', 'data-act': 'remember' }), el('span', { text: o.rememberLabel })) : null,
      el('div', { class: 'btns' },
        o.stayLabel === null ? null : el('button', { 'data-act': 'stay', text: o.stayLabel || 'Stay in browser' }),
        o.openLabel === null ? null : el('button', { class: 'primary', 'data-act': 'open', text: o.openLabel || 'Open' })));
    const scrim = el('div', { class: 'scrim', 'data-act': 'dismiss' });
    open([scrim, sheet], o.kind || 'scheme');
    const act = (e) => {
      if (!e.isTrusted) return;
      const t = e.target.closest && e.target.closest('[data-act]');
      if (!t || t.dataset.act === 'remember') return;
      e.preventDefault();
      e.stopPropagation();
      done(t.dataset.act);
    };
    scrim.addEventListener('click', act);
    sheet.addEventListener('click', act);
    // swipe the sheet down to dismiss
    let y0 = null;
    sheet.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
    sheet.addEventListener('touchmove', (e) => {
      if (y0 == null) return;
      const dy = Math.max(0, e.touches[0].clientY - y0);
      sheet.style.transition = 'none';
      sheet.style.transform = `translateY(${dy}px)`;
    }, { passive: true });
    sheet.addEventListener('touchend', (e) => {
      if (y0 == null) return;
      const dy = (e.changedTouches[0] || {}).clientY - y0;
      y0 = null;
      sheet.style.transition = '';
      sheet.style.transform = '';
      if (dy > 80) done('dismiss');
    });
    setTimeout(() => { try { sheet.focus({ preventScroll: true }); } catch {} }, 50);
    sheet._count = countEl;
    return new Promise((r) => { resolve = r; });
  }

  function notice(o) {
    const btn = o.actionLabel ? el('button', { 'data-act': 'open', text: o.actionLabel }) : null;
    const snack = el('div', { class: 'snack', role: 'status' }, el('span', { text: o.text }), btn);
    open([snack], 'notice');
    // a snackbar doesn't block the page
    host.style.setProperty('inset', 'auto 0 0 0', 'important');
    if (btn) btn.addEventListener('click', (e) => { if (e.isTrusted) done('action'); });
    timer = setTimeout(() => done('timeout'), o.duration || 6000);
    return new Promise((r) => { resolve = r; });
  }

  function bump() {
    if (!resolve || !root) return false;
    count++;
    const c = root.querySelector('.count');
    if (c) c.textContent = ` ×${count}`;
    return true;
  }
  const isOpen = () => !!resolve;
  const hide = () => done('dismiss');

  addEventListener('pagehide', () => { if (resolve) done('dismiss'); });

  return { ask, notice, bump, hide, isOpen };
})();
