const HELP = {
  ask: 'Asks every time: Open app, or Stay in browser.',
  block: 'Never opens apps; shows a short notice you can tap to open the app anyway.',
  silent: 'Never opens apps and shows nothing. Check "Recently caught" to see what was stopped.',
};
const $ = (id) => document.getElementById(id);
let currentHost = null;

function chips(el, items, empty, onRemove) {
  el.textContent = '';
  if (!items.length) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = empty; el.append(p); }
  for (const [label, key] of items) {
    const c = document.createElement('span');
    c.className = 'chip';
    c.textContent = label;
    const x = document.createElement('button');
    x.textContent = '✕';
    x.title = 'Remove';
    x.onclick = () => onRemove(key);
    c.append(x);
    el.append(c);
  }
}

async function render() {
  const s = await chrome.storage.local.get(SDL.DEFAULTS);
  for (const id of ['enabled', 'gestureSchemes', 'blockRedirects', 'appLinks']) $(id).checked = s[id];
  document.querySelector(`input[name=mode][value=${s.mode}]`).checked = true;
  $('modeHelp').textContent = HELP[s.mode];
  $('siteAllow').checked = !!currentHost && s.allowSites.includes(currentHost);
  chips($('allowList'), s.allowSites.map((h) => [h, h]), 'None.', (h) => chrome.storage.local.set({ allowSites: s.allowSites.filter((v) => v !== h) }));
  chips($('choiceList'), Object.entries(s.appChoices).map(([d, v]) => [`${d}: ${v === 'app' ? 'open in app' : 'stay in browser'}`, d]), 'None.', (d) => {
    const c = { ...s.appChoices }; delete c[d]; chrome.storage.local.set({ appChoices: c });
  });
  if (document.activeElement !== $('appDomains')) $('appDomains').value = SDL.appDomains(s).join('\n');

  const { log = [] } = await chrome.storage.session.get('log');
  const ul = $('log');
  ul.textContent = '';
  if (!log.length) ul.innerHTML = '<li class="empty">Nothing yet.</li>';
  for (const e of log.slice(0, 20)) {
    const li = document.createElement('li');
    const u = document.createElement('div');
    u.className = 'mono';
    u.textContent = e.url;
    const m = document.createElement('div');
    m.className = 'meta';
    m.textContent = `${e.host || ''} · ${e.vector}${e.gesture ? ' · tapped' : ''} · ${new Date(e.time).toLocaleTimeString()}`;
    li.append(u, m);
    ul.append(li);
  }
}

(async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const u = tab && tab.url ? new URL(tab.url) : null;
    if (u && /^https?:$/.test(u.protocol)) currentHost = u.hostname;
  } catch {}
  if (currentHost) $('site').textContent = currentHost; else $('siteBox').hidden = true;
  render();
})();

for (const id of ['enabled', 'gestureSchemes', 'blockRedirects', 'appLinks']) {
  $(id).onchange = (e) => chrome.storage.local.set({ [id]: e.target.checked });
}
document.querySelectorAll('input[name=mode]').forEach((r) => (r.onchange = () => chrome.storage.local.set({ mode: r.value })));
$('siteAllow').onchange = async (e) => {
  const { allowSites } = await chrome.storage.local.get(SDL.DEFAULTS);
  const set = new Set(allowSites);
  e.target.checked ? set.add(currentHost) : set.delete(currentHost);
  chrome.storage.local.set({ allowSites: [...set] });
};
$('saveDomains').onclick = () => {
  const list = $('appDomains').value.split(/[\s,]+/).map((x) => x.trim().toLowerCase().replace(/^https?:\/\//, '')).filter(Boolean);
  chrome.storage.local.set({ appDomains: [...new Set(list)] });
};
$('resetDomains').onclick = () => { $('appDomains').blur(); chrome.storage.local.set({ appDomains: null }); };
chrome.storage.onChanged.addListener(render);
