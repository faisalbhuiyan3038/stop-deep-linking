// Test site: each page launches an app using a different technique.
import http from 'node:http';

const INTENT = 'intent://scan/#Intent;scheme=zxing;package=com.google.zxing.client.android;S.browser_fallback_url=https%3A%2F%2Fexample.com%2Ffallback;end';

const page = (body, head = '') => `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">${head}<title>t</title></head>
<body><h1>test</h1>${body}</body></html>`;

// id -> { html, expect: url fragment the browser would try to launch, gesture: needs a click }
export const CASES = {
  'location-href':   { html: page(`<script>location.href=${JSON.stringify(INTENT)}</script>`), expect: 'intent://scan' },
  'location-replace':{ html: page(`<script>location.replace('market://details?id=com.example')</script>`), expect: 'market://details' },
  'location-assign': { html: page(`<script>setTimeout(()=>location.assign('fb://profile/123'),300)</script>`), expect: 'fb://profile' },
  'window-location': { html: page(`<script>window.location='snssdk1128://aweme/detail/1'</script>`), expect: 'snssdk1128://' },
  'top-location':    { html: page(`<script>top.location.href='twitter://user?id=1'</script>`), expect: 'twitter://user' },
  'meta-refresh':    { html: page('', `<meta http-equiv="refresh" content="0;url=zoomus://zoom.us/join?confno=1">`), expect: 'zoomus://' },
  'window-open':     { html: page(`<script>window.open('instagram://user?username=x')</script>`), expect: 'instagram://' },
  'iframe-src':      { html: page(`<script>const f=document.createElement('iframe');f.src='youtube://watch?v=1';document.body.append(f)</script>`), expect: 'youtube://' },
  'iframe-attr':     { html: page(`<script>const f=document.createElement('iframe');f.setAttribute('src','spotify://track/1');document.body.append(f)</script>`), expect: 'spotify://' },
  'iframe-html':     { html: page(`<div id=d></div><script>d.innerHTML='<iframe src="reddit://r/all"></iframe>'</script>`), expect: 'reddit://' },
  'iframe-static':   { html: page(`<iframe src="pinterest://board/1"></iframe>`), expect: 'pinterest://' },
  'form-submit':     { html: page(`<form id=f action="whatsapp://send" method=get><input name=text value=hi></form><script>f.submit()</script>`), expect: 'whatsapp://send' },
  'form-blank':      { html: page(`<form id=f target=_blank action="tg://resolve" method=get><input name=domain value=x></form><script>f.submit()</script>`), expect: 'tg://resolve' },
  'synthetic-click': { html: page(`<a id=a href="linkedin://profile/1">x</a><script>a.click()</script>`), expect: 'linkedin://' },
  'delayed-redirect':{ html: page(`<script>setTimeout(()=>location.href='market://details?id=late',1500)</script>`), expect: 'market://details?id=late' },
  'http-redirect':   { redirect: 'market://details?id=redirected', expect: 'market://details?id=redirected' },
  'http-redirect-chain': { redirect: '/case/http-redirect', expect: 'market://details?id=redirected' },
  'xorigin-iframe':  { html: (p2) => page(`<iframe src="http://localhost:${p2}/case/location-href-frame"></iframe>`), expect: 'msteams://' },
  'location-href-frame': { html: page(`<script>location.href='msteams://l/meetup-join/1'</script>`), expect: 'msteams://', internal: true },
  // ---- user taps ----
  'click-intent':    { html: page(`<a id=t href="${INTENT}" style="display:block;font-size:40px">Open in app</a>`), expect: 'intent://scan', click: '#t' },
  'click-blank':     { html: page(`<a id=t target=_blank href="vnd.youtube://watch?v=1" style="display:block;font-size:40px">Open</a>`), expect: 'vnd.youtube://', click: '#t' },
  'click-js':        { html: page(`<button id=t style="font-size:40px" onclick="location.href='amzn://apps/android?p=x'">Open</button>`), expect: 'amzn://apps', click: '#t' },
  'click-span-in-a': { html: page(`<a href="fb://page/1"><span id=t style="font-size:40px">Inner</span></a>`), expect: 'fb://page', click: '#t' },
  // ---- https App Links: tap-driven cross-site navigations must be loaded by the browser ----
  // (OTHER is replaced with the second server's origin = a different site)
  'applink-click':   { html: page(`<a id=t href="OTHER/ok?v=click" style="display:block;font-size:40px">YouTube video</a>`), click: '#t', route: 'OTHER/ok?v=click' },
  'applink-js':      { html: page(`<button id=t style="font-size:40px" onclick="location.href='OTHER/ok?v=js'">Go</button>`), click: '#t', route: 'OTHER/ok?v=js' },
  'applink-blank':   { html: page(`<a id=t target=_blank href="OTHER/ok?v=blank" style="display:block;font-size:40px">New tab</a>`), click: '#t', route: 'OTHER/ok?v=blank', newTab: true },
  'applink-google':  { html: page(`<a id=t href="/url?q=OTHER/ok%3Fv%3Dgoogle&sa=U" style="display:block;font-size:40px">Result</a>`), click: '#t', route: 'OTHER/ok?v=google', fakeOrigin: 'https://www.google.com' },
  'applink-bing':    { html: page(`<a id=t href="/ck/a?!&&p=abc&u=BING64&ntb=1" style="display:block;font-size:40px">Result</a>`), click: '#t', route: 'OTHER/ok?v=bing', fakeOrigin: 'https://www.bing.com' },
  // left to the page (no tap / same origin / POST / same document)
  'applink-auto':    { html: page(`<script>location.href='OTHER/ok?v=auto'</script>`), native: 'OTHER/ok?v=auto' },
  'applink-same':    { html: page(`<a id=t href="/ok?v=same" style="display:block;font-size:40px">same</a>`), click: '#t', native: '/ok?v=same' },
  'applink-post':    { html: page(`<form method=post action="OTHER/ok?v=post"><input name=a value=1><button id=t style="font-size:40px">Send</button></form>`), click: '#t', native: 'OTHER/ok?v=post' },
  'applink-hash':    { html: page(`<a id=t href="#section" style="display:block;font-size:40px">hash</a><div style="height:3000px"></div><p id=section>s</p>`), click: '#t', native: '#section' },
  'spa-intercept':   { html: page(`<a id=t href="/spa/next" style="display:block;font-size:40px">spa</a><script>navigation.addEventListener('navigate',e=>{if(e.canIntercept&&new URL(e.destination.url).pathname==='/spa/next')e.intercept({handler(){document.title='spa-ok'}})})</script>`), click: '#t', native: '/spa/next', title: 'spa-ok' },
  // ---- must NOT be blocked ----
  'mailto-click':    { html: page(`<a id=t href="mailto:a@b.c" style="font-size:40px">mail</a>`), expect: 'mailto:a@b.c', click: '#t', allowed: true },
  'mailto-auto':     { html: page(`<script>location.href='mailto:spam@b.c'</script>`), expect: 'mailto:spam@b.c' },
  'normal-link':     { html: page(`<a id=t href="/ok" style="font-size:40px">next</a>`), click: '#t', navigatesTo: '/ok', allowed: true },
  'normal-redirect': { html: page(`<script>location.href='/ok'</script>`), navigatesTo: '/ok', allowed: true },
  'normal-302':      { redirect: '/ok', navigatesTo: '/ok', allowed: true },
};

export const other = (p2) => `http://localhost:${p2}`;

export function start(port = 0) {
  return new Promise((resolve) => {
    let p2 = 0;
    const handler = (req, res) => {
      const url = new URL(req.url, 'http://x');
      if (url.pathname === '/ok') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(page('<p id=ok>ok</p>')); }
      const m = url.pathname.match(/^\/case\/([\w-]+)$/);
      const c = m && CASES[m[1]];
      if (!c) { res.writeHead(404); return res.end('nf'); }
      if (c.redirect) { res.writeHead(302, { location: c.redirect }); return res.end(); }
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end((typeof c.html === 'function' ? c.html(p2) : c.html).replaceAll('OTHER', `http://localhost:${p2}`));
    };
    const s1 = http.createServer(handler), s2 = http.createServer(handler);
    s2.listen(0, '127.0.0.1', () => {
      p2 = s2.address().port;
      s1.listen(port, '127.0.0.1', () => resolve({ port: s1.address().port, port2: p2, close: () => { s1.close(); s2.close(); } }));
    });
  });
}
