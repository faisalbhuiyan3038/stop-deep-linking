// Shared by the service worker, the content-script bridge and the extension pages.
// (Plain script, not a module: content scripts can't import.)
var SDL = (() => {
  // Sites whose Android apps claim their links (App Links). Tapping one of these opens the
  // app on a phone that has it installed, so the extension asks first. Entries are a host
  // (matches subdomains too) or host/path-prefix. Editable in the popup.
  const DEFAULT_APP_DOMAINS = [
    // Google
    'play.google.com', 'youtube.com', 'youtu.be', 'music.youtube.com', 'maps.google.com', 'google.com/maps',
    'maps.app.goo.gl', 'goo.gl/maps', 'meet.google.com', 'drive.google.com', 'docs.google.com', 'photos.google.com',
    'photos.app.goo.gl', 'mail.google.com', 'calendar.google.com',
    // Meta
    'facebook.com', 'fb.com', 'fb.me', 'fb.watch', 'm.me', 'messenger.com', 'instagram.com', 'instagr.am',
    'threads.net', 'threads.com', 'whatsapp.com', 'wa.me',
    // social / chat
    'x.com', 'twitter.com', 't.co', 'tiktok.com', 'reddit.com', 'redd.it', 'linkedin.com', 'lnkd.in',
    'pinterest.com', 'pin.it', 'snapchat.com', 'discord.com', 'discord.gg', 't.me', 'telegram.me', 'telegram.org',
    'quora.com', 'tumblr.com', 'vk.com', 'line.me', 'viber.com', 'signal.me', 'bsky.app',
    // media
    'spotify.com', 'spotify.link', 'soundcloud.com', 'twitch.tv', 'netflix.com', 'primevideo.com',
    'disneyplus.com', 'hotstar.com', 'medium.com',
    // shopping / services
    'amazon.com', 'amazon.in', 'amazon.co.uk', 'amazon.de', 'amazon.ca', 'amazon.com.au', 'amzn.to', 'amzn.eu',
    'a.co', 'aliexpress.com', 'a.aliexpress.com', 's.click.aliexpress.com', 'temu.com', 'shein.com',
    'ebay.com', 'flipkart.com', 'myntra.com', 'meesho.com', 'shopee.com', 'lazada.com', 'daraz.com.bd',
    'daraz.pk', 'daraz.lk', 'foodpanda.com.bd', 'foodpanda.com', 'uber.com', 'booking.com', 'airbnb.com',
    'zoom.us', 'teams.microsoft.com', 'teams.live.com', 'paypal.com', 'paypal.me',
  ];
  const DEFAULTS = {
    enabled: true, mode: 'ask', allowSites: [], gestureSchemes: true, blockRedirects: true,
    appLinks: true, appDomains: null /* null = DEFAULT_APP_DOMAINS */, appChoices: {},
  };
  const GESTURE_SCHEMES = ['mailto:', 'tel:', 'sms:'];

  const hostMatches = (host, d) => host === d || host.endsWith('.' + d);
  const appDomains = (s) => (Array.isArray(s.appDomains) ? s.appDomains : DEFAULT_APP_DOMAINS);

  // The list entry (e.g. "youtube.com" or "google.com/maps") an http(s) URL falls under.
  function appEntryFor(url, domains) {
    let u;
    try { u = new URL(url); } catch { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    const host = u.hostname.toLowerCase();
    let best = null;
    for (const raw of domains) {
      const e = String(raw).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^\*\./, '');
      if (!e) continue;
      const i = e.indexOf('/');
      const d = i < 0 ? e : e.slice(0, i);
      const path = i < 0 ? '' : e.slice(i);
      // google.com/maps also matches google.co.in/maps etc.? No: keep it exact, but allow www.
      if (!hostMatches(host, d)) continue;
      if (path && !u.pathname.toLowerCase().startsWith(path)) continue;
      if (!best || e.length > best.length) best = e;
    }
    return best;
  }

  function parseIntent(raw) {
    if (!/^intent:/i.test(raw)) return null;
    const [body, frag = ''] = raw.split('#Intent;');
    const p = {};
    for (const part of frag.split(';')) {
      const i = part.indexOf('=');
      if (i > 0) { try { p[part.slice(0, i)] = decodeURIComponent(part.slice(i + 1)); } catch { p[part.slice(0, i)] = part.slice(i + 1); } }
    }
    return { body: body.slice('intent:'.length), scheme: p.scheme, package: p.package, fallback: p['S.browser_fallback_url'] };
  }

  // A web URL to show instead of the app, if the link carries one.
  function fallbackFor(raw) {
    const it = parseIntent(raw);
    if (it) {
      if (it.fallback && /^https?:\/\//i.test(it.fallback)) return it.fallback;
      if (/^https?$/i.test(it.scheme || '') && it.body.startsWith('//')) return it.scheme.toLowerCase() + ':' + it.body;
      return null;
    }
    let u;
    try { u = new URL(raw); } catch { return null; }
    if (u.protocol === 'market:') {
      const id = u.searchParams.get('id');
      return id ? 'https://play.google.com/store/apps/details?id=' + encodeURIComponent(id) : null;
    }
    for (const k of ['url', 'link', 'fallback', 'fallback_url', 'web_url', 'u']) {
      const v = u.searchParams.get(k);
      if (v && /^https?:\/\//i.test(v)) return v;
    }
    return null;
  }

  // An intent:// URL that asks Android to open an https link in the app that handles it.
  // (A plain same-host navigation would stay in the browser.)
  function intentForWeb(url) {
    const u = new URL(url);
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.slice(0, -1)};action=android.intent.action.VIEW;` +
      `category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodeURIComponent(url)};end`;
  }

  function describe(url) {
    try {
      const u = new URL(url);
      if (/^https?:$/.test(u.protocol)) return `the ${u.hostname.replace(/^(www|m)\./, '')} app`;
      if (u.protocol === 'intent:') {
        const it = parseIntent(url);
        return it.package ? it.package : it.scheme ? `a ${it.scheme} app` : 'an Android app';
      }
      if (u.protocol === 'market:') return 'the Play Store';
      if (u.protocol === 'itms-apps:') return 'the App Store';
      if (u.protocol === 'mailto:') return 'your email app';
      if (u.protocol === 'tel:') return 'the phone app';
      return `a ${u.protocol.slice(0, -1)} app`;
    } catch { return 'an app'; }
  }

  return { DEFAULT_APP_DOMAINS, DEFAULTS, GESTURE_SCHEMES, hostMatches, appDomains, appEntryFor, parseIntent, fallbackFor, intentForWeb, describe };
})();
