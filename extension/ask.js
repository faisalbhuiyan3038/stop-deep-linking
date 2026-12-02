// The extension's own prompt page. Shown
//   ask.html?k=hop#<redirecting URL>  instead of a server redirect the extension caught
//     (to an app scheme, to a site with an app, or right after a tap to a site not yet
//     checked: that one goes on at once if the site has no app);
//   ask.html?k=t&t=<token>            in a popup a page opened and drove to an app itself.
const params = new URLSearchParams(location.search);
const kind = params.get('k');
const src = location.hash.slice(1);

// Back button from the next page lands here again: skip over this page.
const nav = performance.getEntriesByType('navigation')[0];
const skipBack = () => { if (history.length > 1) history.back(); else window.close(); };
addEventListener('pageshow', (e) => { if (e.persisted) skipBack(); });

(async () => {
  if (nav && nav.type === 'back_forward') return skipBack();
  const s = await chrome.storage.local.get(SDL.DEFAULTS);
  const tab = await chrome.tabs.getCurrent();
  const send = (m) => chrome.runtime.sendMessage({ ...m, tabId: tab.id });
  const bounce = (u) => send({ type: 'bounce', url: u });
  const leave = () => (kind === 't' && history.length <= 1 ? window.close() : skipBack());
  const record = (info) => send({ type: 'blocked', info }).catch(() => {});

  let target, from;
  if (kind === 't') {
    const info = await send({ type: 'ask-info', t: params.get('t') });
    if (!info) return gone('This prompt has expired.');
    target = info.url;
    from = info.host || '';
  } else {
    from = SDL.hostOf(src);
    const r = await send({ type: 'redirect-info', src });
    target = r && r.target;
  }

  if (!target) {
    const r = await SDLSheet.ask({
      kind: 'scheme', title: 'This link tried to open an app', subtitle: from, url: src, letter: '!',
      openLabel: null, stayLabel: 'Go back',
    });
    void r;
    return leave();
  }

  // ---- a web page ----
  if (SDL.isWeb(target)) {
    const v = await send({ type: 'classify', url: target });
    if (!v || v.verdict !== 'app' || !s.appLinks) return location.replace(target); // no app: go on, still in the browser
    const key = SDL.choiceKey(v);
    const choice = s.appChoices[key];
    if (choice === 'app') return openApp(target, v, key);
    record({ url: target, vector: 'app-link:redirect', page: src, host: from });
    if (choice === 'browser' || s.mode !== 'ask') return bounce(target);
    const app = SDL.appName(target, v.packages);
    const icon = await Promise.race([send({ type: 'icon', url: target }).catch(() => null), new Promise((r) => setTimeout(r, 250, null))]);
    document.title = `Open in ${app.name}?`;
    const r = await SDLSheet.ask({
      kind: 'app', title: 'Open in %s?', strong: app.name, subtitle: SDL.hostOf(target).replace(/^www\./, ''),
      url: target, icon, letter: app.name[0].toUpperCase(),
      openLabel: 'Open', stayLabel: 'Stay in browser', rememberLabel: `Remember my choice for ${key}`,
    });
    const remember = async (val) => {
      if (!r.remember) return;
      const { appChoices = {} } = await chrome.storage.local.get('appChoices');
      await chrome.storage.local.set({ appChoices: { ...appChoices, [key]: val } });
    };
    if (r.act === 'open') { await remember('app'); return openApp(target, v, key); }
    if (r.act === 'stay') { await remember('browser'); return bounce(target); }
    return leave();
  }

  // ---- an app scheme ----
  record({ url: target, vector: kind === 't' ? 'popup' : 'http-redirect', page: src, host: from });
  const skey = from + '|' + SDL.schemeKey(target);
  const choice = s.schemeChoices[skey];
  const fallback = SDL.fallbackFor(target);
  if (choice === 'app' || (from && s.allowSites.includes(from))) return location.replace(target);
  if (choice === 'browser' || s.mode === 'silent') return fallback ? bounce(fallback) : leave();
  const app = SDL.appName(target);
  document.title = `Open ${app.name}?`;
  const r = await SDLSheet.ask({
    kind: 'scheme', title: `${from || 'This link'} wants to open %s`, strong: app.name, subtitle: app.detail,
    url: target, letter: (app.name.replace(/^(an?|the|your) /, '')[0] || '↗').toUpperCase(),
    openLabel: 'Open', stayLabel: fallback ? 'Stay in browser' : 'Cancel',
    rememberLabel: from ? `Remember my choice for ${from}` : null,
  });
  const remember = async (val) => {
    if (!r.remember || !from) return;
    const { schemeChoices = {} } = await chrome.storage.local.get('schemeChoices');
    await chrome.storage.local.set({ schemeChoices: { ...schemeChoices, [skey]: val } });
  };
  if (r.act === 'open') { await remember('app'); location.href = target; return; }
  if (r.act === 'stay') await remember('browser');
  if (fallback) return bounce(fallback);
  leave();

  async function openApp(url, v, key) {
    const pkg = v.packages && v.packages.length === 1 ? v.packages[0] : '';
    await send({ type: 'opening', url, key });
    location.href = SDL.intentForWeb(url, pkg);
  }
  function gone(text) {
    document.getElementById('gone').textContent = text;
    document.getElementById('gone').hidden = false;
  }
})();
