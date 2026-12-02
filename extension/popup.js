const HELP = {
  ask: 'Asks each time: Open, or Stay in browser.',
  block: 'Never opens apps; shows a short notice with an “Open” button.',
  silent: 'Never opens apps and shows nothing. “Recently caught” lists what was stopped.',
};
const $ = (id) => document.getElementById(id);
let currentHost = null;

function chips(el, items, empty, onRemove) {
  el.textContent = '';
  if (!items.length) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = empty; el.append(p); return; }
  for (const { label, sub, key } of items) {
    const c = document.createElement('span');
    c.className = 'chip';
    const t = document.createElement('span');
    t.className = 't';
    t.textContent = label;
    if (sub) { const s = document.createElement('small'); s.textContent = sub; t.append(s); }
    const x = document.createElement('button');
    x.textContent = '✕';
    x.title = 'Remove';
    x.setAttribute('aria-label', 'Remove ' + label);
    x.onclick = () => onRemove(key);
    c.append(t, x);
    el.append(c);
  }
}
const without = (obj, k) => { const o = { ...obj }; delete o[k]; return o; };
const normSite = (v) => v.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^\*\./, '').replace(/\/$/, '');

async function render() {
  const all = await chrome.storage.local.get(null);
  const s = { ...SDL.DEFAULTS };
  for (const k in SDL.DEFAULTS) if (k in all) s[k] = all[k];
  for (const id of ['enabled', 'gestureSchemes', 'blockRedirects', 'appLinks']) $(id).checked = s[id];
  document.querySelector(`input[name=mode][value=${s.mode}]`).checked = true;
  $('modeHelp').textContent = HELP[s.mode];
  $('siteAllow').checked = !!currentHost && s.allowSites.includes(currentHost);

  const choices = [
    ...Object.entries(s.appChoices).map(([d, v]) => ({ label: d, sub: v === 'app' ? 'open in app' : 'stay in browser', key: ['appChoices', d] })),
    ...Object.entries(s.schemeChoices).map(([k, v]) => {
      const [site, what] = k.split('|');
      return { label: `${site} → ${what.replace(/:$/, '')}`, sub: v === 'app' ? 'open' : 'never', key: ['schemeChoices', k] };
    }),
  ];
  chips($('choiceList'), choices, 'None.', ([field, k]) => chrome.storage.local.set({ [field]: without(s[field], k) }));
  chips($('notInstalledList'), Object.keys(s.notInstalled).map((d) => ({ label: d, key: d })), 'None.',
    (d) => chrome.storage.local.set({ notInstalled: without(s.notInstalled, d) }));
  chips($('allowList'), s.allowSites.map((h) => ({ label: h, key: h })), 'None.', (h) => chrome.storage.local.set({ allowSites: s.allowSites.filter((v) => v !== h) }));
  chips($('manualList'), s.appHostsManual.map((h) => ({ label: h, key: h })), 'None.', (h) => chrome.storage.local.set({ appHostsManual: s.appHostsManual.filter((v) => v !== h) }));
  chips($('neverList'), s.neverAsk.map((h) => ({ label: h, key: h })), 'None.', (h) => chrome.storage.local.set({ neverAsk: s.neverAsk.filter((v) => v !== h) }));

  const detected = Object.keys(all).filter((k) => k.startsWith(SDL.AL_PREFIX) && all[k].a)
    .map((k) => ({ host: k.slice(SDL.AL_PREFIX.length), e: all[k] })).sort((x, y) => y.e.t - x.e.t);
  chips($('detectedList'), detected.map(({ host, e }) => ({ label: host, sub: (e.p || []).slice(0, 2).join(', ') + ((e.p || []).length > 2 ? ' …' : ''), key: host })),
    'None yet: sites are checked when you open links to them.', (h) => chrome.runtime.sendMessage({ type: 'forget-applinks', host: h }));

  const { log = [] } = await chrome.storage.session.get('log');
  const ul = $('log');
  ul.textContent = '';
  if (!log.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = 'Nothing yet.'; ul.append(li); }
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
for (const [form, key] of [['manualAdd', 'appHostsManual'], ['neverAdd', 'neverAsk']]) {
  $(form).onsubmit = async (e) => {
    e.preventDefault();
    const input = $(form).querySelector('input');
    const v = normSite(input.value);
    if (!v || !/^[a-z0-9.-]+\.[a-z0-9-]+(\/\S*)?$/.test(v)) { input.focus(); return; }
    const cur = (await chrome.storage.local.get({ [key]: [] }))[key];
    if (!cur.includes(v)) await chrome.storage.local.set({ [key]: [...cur, v] });
    input.value = '';
  };
}
$('forgetAll').onclick = () => chrome.runtime.sendMessage({ type: 'forget-applinks' });
let t = null;
chrome.storage.onChanged.addListener(() => { clearTimeout(t); t = setTimeout(render, 50); });
