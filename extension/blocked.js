const src = location.hash.slice(1);
document.getElementById('src').textContent = src || '(unknown)';
document.getElementById('back').onclick = () => (history.length > 1 ? history.back() : window.close());
chrome.runtime.sendMessage({
  type: 'blocked',
  info: { url: '(HTTP redirect to app)', vector: 'http-redirect', page: src, host: (() => { try { return new URL(src).hostname; } catch { return ''; } })() },
}).catch(() => {});
