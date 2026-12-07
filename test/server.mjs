// One local HTTP server that plays several sites (the browser maps *.test to 127.0.0.1):
//   site.test        the page you are on
//   app.test         a site whose app is installed (publishes assetlinks.json, like youtube.com)
//   other-app.test   another such site, never seen before by the extension
//   *.wild.test      an app with a wildcard App Link (assetlinks.json only on wild.test)
//   slow.test        an app site whose assetlinks.json takes 6 s (the extension must not hang)
//   web.test         an ordinary site with no app (assetlinks.json: 404)
//   short.test       a link shortener / interstitial
//   www.google.test  a search engine with /url?q= click-tracking links
import http from 'node:http';

export const APP_HOSTS = ['app.test', 'other-app.test', 'wild.test']; // apps "installed" on the simulated phone
// sites that publish assetlinks.json (an app exists; installed or not)
const ASSETLINKS = { 'app.test': 'com.example.app', 'other-app.test': 'com.example.other', 'wild.test': 'com.example.wild', 'slow.test': 'com.example.slow', 'uninstalled.test': 'com.example.gone' };

let PORT = 0;
export const u = (host, path = '/') => `http://${host}:${PORT}${path}`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const page = (body, head = '') => `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">${head}<title>t</title>
<style>a,button{display:block;font-size:34px;margin:24px 8px;padding:12px}</style></head>
<body><h1>test</h1>${body}</body></html>`;
const link = (href, extra = '') => `<a id=t href="${esc(href)}" ${extra}>tap me</a>`;

// intent:// with a web fallback, like most "Open in app" buttons
const INTENT = () => `intent://scan/#Intent;scheme=zxing;package=com.google.zxing.client.android;S.browser_fallback_url=${encodeURIComponent(u('web.test', '/fallback'))};end`;
// vipshort-style: unknown app, fallback is a Play-Store-like App Link
const INTENT_STORE = () => `intent://open/222958#Intent;scheme=viabrowser;package=com.vipul.via_browser;S.browser_fallback_url=${encodeURIComponent(u('app.test', '/store/apps/details?id=com.vipul.via_browser'))};end`;

// Page bodies, keyed by path on site.test (functions so the port is filled in late).
export const PAGES = {
  // ---- custom schemes fired by the page right after you arrive (by tapping a link) ----
  'location-href': () => page(`<script>location.href=${JSON.stringify(INTENT())}</script>`),
  'location-replace': () => page(`<script>location.replace('market://details?id=com.example')</script>`),
  'location-assign': () => page(`<script>setTimeout(()=>location.assign('fb://profile/123'),300)</script>`),
  'window-location': () => page(`<script>window.location='snssdk1128://aweme/detail/1'</script>`),
  'top-location': () => page(`<script>top.location.href='twitter://user?id=1'</script>`),
  'meta-refresh': () => page('', `<meta http-equiv="refresh" content="0;url=zoomus://zoom.us/join?confno=1">`),
  'form-submit': () => page(`<form id=f action="whatsapp://send" method=get><input name=text value=hi></form><script>f.submit()</script>`),
  'synthetic-click': () => page(`<a id=a href="linkedin://profile/1">x</a><script>a.click()</script>`),
  'delayed-redirect': () => page(`<script>setTimeout(()=>location.href='market://details?id=late',1500)</script>`),
  'mailto-auto': () => page(`<script>location.href='mailto:spam@example.com'</script>`),
  'iframe-src': () => page(`<script>const f=document.createElement('iframe');f.src='youtube://watch?v=1';document.body.append(f)</script>`),
  'iframe-static': () => page(`<iframe src="pinterest://board/1"></iframe>`),
  // ---- custom schemes on tap ----
  'click-intent': () => page(link(INTENT())),
  'click-blank': () => page(link('vnd.youtube://watch?v=1', 'target=_blank')),
  'click-js': () => page(`<button id=t onclick="location.href='amzn://apps/android?p=x'">tap me</button>`),
  'click-span-in-a': () => page(`<a href="fb://page/1"><span id=t>tap me</span></a>`),
  'click-iframe': () => page(`<button id=t onclick="const f=document.createElement('iframe');f.src='spotify://track/1';document.body.append(f)">tap me</button>`),
  'click-window-open': () => page(`<button id=t onclick="window.open('instagram://user?username=x')">tap me</button>`),
  'click-form-blank': () => page(`<form target=_blank action="tg://resolve" method=get><input name=domain value=x><button id=t>tap me</button></form>`),
  'interstitial': () => page(link(INTENT_STORE()) + `<a href="${esc(u('web.test', '/ok'))}">continue in browser</a>`),
  'mailto-tap': () => page(link('mailto:a@example.com')),
  // ---- https App Links ----
  'applink-tap': () => page(link(u('app.test', '/watch?v=tap'))),
  'applink-tap-unknown': () => page(link(u('other-app.test', '/item/1'))),
  'applink-blank': () => page(link(u('app.test', '/watch?v=blank'), 'target=_blank')),
  'applink-js-tap': () => page(`<button id=t onclick="location.href='${u('app.test', '/watch?v=js')}'">tap me</button>`),
  'applink-auto': () => page(`<script>location.href='${u('app.test', '/watch?v=auto')}'</script>`),
  'applink-auto-unknown': () => page(`<script>location.href='${u('other-app.test', '/item/auto')}'</script>`),
  'applink-302-same': () => page(link('/r302?to=' + encodeURIComponent(u('app.test', '/watch?v=302')))),
  'applink-302-same-unknown': () => page(link('/r302?to=' + encodeURIComponent(u('other-app.test', '/item/302')))),
  'applink-shortener': () => page(link(u('short.test', '/s302?to=' + encodeURIComponent(u('app.test', '/watch?v=short'))))),
  'applink-short-js': () => page(link(u('short.test', '/sjs?to=' + encodeURIComponent(u('app.test', '/watch?v=shortjs'))))),
  'applink-post': () => page(`<form method=post action="${u('app.test', '/post')}"><input name=a value=1><button id=t>tap me</button></form>`),
  'applink-window-open': () => page(`<button id=t onclick="window.open('${u('app.test', '/watch?v=open')}')">tap me</button>`),
  'applink-wild': () => page(link(u('sub.wild.test', '/item/w'))),
  'applink-slow': () => page(link(u('slow.test', '/item/slow'))),
  'applink-uninstalled': () => page(link(u('uninstalled.test', '/item/u'))),
  'applink-3hop': () => page(link(u('short.test', '/s302?to=' + encodeURIComponent('/s302?to=' + encodeURIComponent(u('web.test', '/r302?to=' + encodeURIComponent(u('other-app.test', '/item/3hop')))))))),
  // ---- hidden tricks ----
  'popup-drive': () => page(`<button id=t onclick="const w=window.open('');w.location=${esc(JSON.stringify(INTENT()))}">tap me</button>`),
  'popup-drive-applink': () => page(`<button id=t onclick="const w=window.open('');w.location.href='${u('other-app.test', '/item/popup')}'">tap me</button>`),
  'iframe-drive': () => page(`<button id=t onclick="const f=document.createElement('iframe');document.body.append(f);f.contentWindow.location='spotify://track/2'">tap me</button>`),
  'xframe-top-link': () => page(`<iframe id=f style="width:100%;height:400px;border:0" src="${u('web.test', '/frame-top?to=' + encodeURIComponent(u('other-app.test', '/item/frametop')))}"></iframe>`),
  'xframe-top-intent': () => page(`<iframe id=f style="width:100%;height:400px;border:0" src="${u('web.test', '/frame-top?to=' + encodeURIComponent('intent://x#Intent;scheme=fooapp;package=com.foo;end'))}"></iframe>`),
  'intent-spam': () => page(`<script>setInterval(()=>{location.href='fooapp://spam'},300)</script>`),
  // ---- ordinary navigation that must keep working ----
  'normal-link': () => page(link('/ok?v=link')),
  'normal-redirect': () => page(`<script>location.href='/ok?v=script'</script>`),
  'normal-302': () => page(link('/r302?to=/ok%3Fv%3D302')),
  'crosssite-web': () => page(link(u('web.test', '/ok?v=cross'))),
  'hash-link': () => page(`${link('#section')}<div style="height:3000px"></div><p id=section>s</p>`),
  // ---- a caught redirect must continue like the real one (cookie, referrer, fragment) ----
  'hop-ctx-web': () => page(link(u('web.test', '/ctx302?to=' + encodeURIComponent(u('web.test', '/ctx-check'))) + '#frag', 'referrerpolicy=unsafe-url')),
  'hop-ctx-app': () => page(link(u('short.test', '/ctx302?to=' + encodeURIComponent(u('app.test', '/ctx-check'))) + '#frag', 'referrerpolicy=unsafe-url')),
  'spa-intercept': () => page(`${link('/spa/next')}<script>navigation.addEventListener('navigate',e=>{if(e.canIntercept&&new URL(e.destination.url).pathname==='/spa/next')e.intercept({handler(){document.title='spa-ok'}})})</script>`),
};

function handler(req, res) {
  const host = (req.headers.host || '').split(':')[0];
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const html = (s) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(s); };
  if (p === '/.well-known/assetlinks.json') {
    const pkg = ASSETLINKS[host];
    const reply = () => {
      if (!pkg) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: ['00:11'] } }]));
    };
    return host === 'slow.test' ? setTimeout(reply, 6000) : reply();
  }
  if (p === '/r302' || p === '/s302') { res.writeHead(302, { location: url.searchParams.get('to') }); return res.end(); }
  if (p === '/ctx302') { res.writeHead(302, { location: url.searchParams.get('to'), 'set-cookie': 'hopc=1; Path=/; SameSite=Lax' }); return res.end(); }
  if (p === '/ctx-check') {
    const got = { cookie: req.headers.cookie || '', referer: req.headers.referer || '', site: req.headers['sec-fetch-site'] || '' };
    return html(page(`<p id=ok>ctx</p><script>document.title=JSON.stringify({...${JSON.stringify(got)},hash:location.hash})</script>`));
  }
  if (p === '/sjs') return html(page(`<p>redirecting…</p><script>setTimeout(()=>location.replace(${JSON.stringify(url.searchParams.get('to'))}),200)</script>`));
  if (p === '/from') return html(page(link(url.searchParams.get('to'))));
  if (p === '/url' && host.includes('google')) { res.writeHead(302, { location: url.searchParams.get('q') }); return res.end(); }
  if (p === '/search' && host.includes('google')) return html(page(link('/url?q=' + encodeURIComponent(url.searchParams.get('to')) + '&sa=U')));
  if (p === '/xframe') return html(page(`<iframe src="${u('web.test', '/frame-launch')}"></iframe>`));
  if (p === '/frame-top') return html(page(`<a id=t target=_top style="display:block;height:360px" href="${esc(url.searchParams.get('to'))}">tap me</a>`));
  if (p === '/frame-launch') return html(page(`<script>location.href='msteams://l/meetup-join/1'</script>`));
  if (p.startsWith('/case/')) {
    const f = PAGES[p.slice(6)];
    if (f) return html(f());
  }
  if (req.method === 'POST') { req.resume(); return html(page(`<p id=ok>${host} POST ok</p>`)); }
  html(page(`<p id=ok>${host}${p}</p>`));
}

export function start() {
  return new Promise((resolve) => {
    const s = http.createServer(handler);
    s.listen(0, '127.0.0.1', () => { PORT = s.address().port; resolve({ port: PORT, close: () => s.close() }); });
  });
}
