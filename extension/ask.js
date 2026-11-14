// Shown instead of a server redirect the extension caught: ask.html?k=hop#<redirecting URL>.
// The redirect pointed at an app scheme (market://, intent://), at a site with an app,
// or (right after a tap) at some other site. Apps get a question; anything else is
// re-loaded from the browser side at once, where it can't open an app.
const $ = (id) => document.getElementById(id);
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
  const bounce = (u, asked) => send({ type: 'bounce', url: u, asked });
  const show = () => { $('card').hidden = false; document.title = $('what').textContent; };
  const srcHost = (() => { try { return new URL(src).hostname; } catch { return ''; } })();
  const info = await send({ type: 'redirect-info', src });
  const target = info && info.target;

  if (!target) {
    $('what').textContent = 'A redirect was stopped';
    $('why').textContent = 'This link tried to leave the browser.';
    $('url').textContent = src;
    $('open').hidden = true;
    document.querySelector('.remember').hidden = true;
    $('stay').textContent = 'Go back';
    $('stay').onclick = skipBack;
    return show();
  }

  if (/^https?:/i.test(target)) {
    const entry = SDL.appEntryFor(target, SDL.appDomains(s));
    const choice = entry && s.appChoices[entry];
    if (!entry || choice || s.mode !== 'ask' || !s.appLinks) {
      if (choice === 'app') {
        await send({ type: 'pass' });
        location.replace(target); // still the tap's navigation chain: opens the app, as chosen
      } else {
        if (entry) send({ type: 'blocked', info: { url: target, vector: 'app-link:redirect', page: src, host: srcHost } }).catch(() => {});
        bounce(target, !!entry);
      }
      return;
    }
    send({ type: 'blocked', info: { url: target, vector: 'app-link:redirect', page: src, host: srcHost } }).catch(() => {});
    $('what').textContent = `Open in ${SDL.describe(target)}?`;
    $('why').textContent = `${srcHost || 'The link'} redirects to a site that has an app.`;
    $('url').textContent = target;
    $('rememberLabel').textContent = `Remember for ${entry}`;
    const remember = async (v) => {
      if (!$('remember').checked) return;
      const { appChoices = {} } = await chrome.storage.local.get('appChoices');
      await chrome.storage.local.set({ appChoices: { ...appChoices, [entry]: v } });
    };
    $('open').onclick = async () => {
      await remember('app');
      await send({ type: 'pass' });
      location.href = target;
    };
    $('stay').onclick = async () => { await remember('browser'); bounce(target, true); };
    return show();
  }

  // app scheme
  send({ type: 'blocked', info: { url: target, vector: 'http-redirect', page: src, host: srcHost } }).catch(() => {});
  $('what').textContent = `${srcHost || 'This link'} wants to open ${SDL.describe(target)}`;
  $('why').textContent = 'The link redirected to an app instead of a web page.';
  $('url').textContent = target;
  $('rememberLabel').textContent = `Always allow ${srcHost} to open apps`;
  const fallback = SDL.fallbackFor(target);
  $('stay').textContent = fallback ? 'Stay in browser' : 'Go back';
  $('open').onclick = async () => {
    if ($('remember').checked && srcHost) {
      const { allowSites = [] } = await chrome.storage.local.get('allowSites');
      if (!allowSites.includes(srcHost)) await chrome.storage.local.set({ allowSites: [...allowSites, srcHost] });
    }
    location.href = target;
  };
  $('stay').onclick = () => (fallback ? bounce(fallback, true) : skipBack());
  show();
})();
