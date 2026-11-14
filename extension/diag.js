const $ = (id) => document.getElementById(id);
const sync = () => { $('plain').href = $('url').value; };
$('url').value = $('preset').value;
$('preset').onchange = () => { $('url').value = $('preset').value; sync(); };
$('url').oninput = sync;
sync();

document.querySelectorAll('button[data-m]').forEach((b) => {
  b.onclick = async () => {
    const url = $('url').value.trim();
    const m = b.dataset.m;
    if (m === 'delay') {
      let n = 6;
      const tick = () => { $('count').textContent = n ? `Navigating in ${n}s…` : ''; if (n-- === 0) location.href = url; else setTimeout(tick, 1000); };
      return tick();
    }
    const tab = await chrome.tabs.getCurrent();
    await chrome.runtime.sendMessage({ type: 'route', url, newTab: m === 'newtab', via: m === 'bounce' ? 'bounce' : 'tab', tabId: tab.id });
  };
});
