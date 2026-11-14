const DEFAULTS = { enabled: true, mode: 'ask', allowSites: [], gestureSchemes: true, blockRedirects: true, appLinks: true, routeVia: 'tab' };
const HELP = {
  ask: 'Shows a prompt: Open app, Open in browser, or Always allow here.',
  block: 'Blocks and shows a short notice you can tap to open the app anyway.',
  silent: 'Blocks without any notice. Check this list to see what was stopped.',
};
const $ = (id) => document.getElementById(id);
let currentHost = null;

async function render() {
  const s = await chrome.storage.local.get(DEFAULTS);
  $('enabled').checked = s.enabled;
  $('gestureSchemes').checked = s.gestureSchemes;
  $('blockRedirects').checked = s.blockRedirects;
  $('appLinks').checked = s.appLinks;
  $('routeVia').value = s.routeVia;
  document.querySelector(`input[name=mode][value=${s.mode}]`).checked = true;
  $('modeHelp').textContent = HELP[s.mode];
  $('siteAllow').checked = !!currentHost && s.allowSites.includes(currentHost);

  const al = $('allowList');
  al.textContent = '';
  if (!s.allowSites.length) al.innerHTML = '<p class="empty">None — every site is blocked.</p>';
  for (const h of s.allowSites) {
    const c = document.createElement('span');
    c.className = 'chip';
    c.textContent = h;
    const x = document.createElement('button');
    x.textContent = '✕';
    x.title = 'Remove';
    x.onclick = () => chrome.storage.local.set({ allowSites: s.allowSites.filter((v) => v !== h) });
    c.append(x);
    al.append(c);
  }

  const { log = [] } = await chrome.storage.session.get('log');
  const ul = $('log');
  ul.textContent = '';
  if (!log.length) ul.innerHTML = '<li class="empty">Nothing blocked yet.</li>';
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

$('routeVia').onchange = (e) => chrome.storage.local.set({ routeVia: e.target.value });
for (const id of ['enabled', 'gestureSchemes', 'blockRedirects', 'appLinks']) {
  $(id).onchange = (e) => chrome.storage.local.set({ [id]: e.target.checked });
}
document.querySelectorAll('input[name=mode]').forEach((r) => (r.onchange = () => chrome.storage.local.set({ mode: r.value })));
$('siteAllow').onchange = async (e) => {
  const { allowSites } = await chrome.storage.local.get(DEFAULTS);
  const set = new Set(allowSites);
  e.target.checked ? set.add(currentHost) : set.delete(currentHost);
  chrome.storage.local.set({ allowSites: [...set] });
};
chrome.storage.onChanged.addListener(render);
